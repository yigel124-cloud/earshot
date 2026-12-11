// Earshot's CoinGecko proxy. The Android app calls this Worker; the Worker calls CoinGecko
// with the API key, which lives only in the Worker's secret store. Nothing here logs,
// echoes or returns the key.

import { resolveRoute, RouteError, type Upstream } from './routes'

export interface Env {
  /** CoinGecko Pro API key (Analyst plan). Set with `wrangler secret put COINGECKO_API_KEY`. */
  COINGECKO_API_KEY?: string
  /** Optional Workers rate limiting binding, keyed by client IP. */
  PER_IP?: { limit(options: { key: string }): Promise<{ success: boolean }> }
}

const PRO_BASE = 'https://pro-api.coingecko.com/api/v3'
const PUBLIC_BASE = 'https://api.coingecko.com/api/v3'
const ATTRIBUTION = 'Data provided by CoinGecko (https://www.coingecko.com)'

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
  'access-control-max-age': '86400',
}

// Per-isolate limits. They back up the PER_IP binding and keep a single isolate from
// spending the key's per-minute budget on its own.
const CLIENT_LIMIT = 120 // requests per client IP per minute
const UPSTREAM_LIMIT = 240 // upstream calls per isolate per minute

const clientWindows = new Map<string, { start: number; count: number }>()
let upstreamWindow = { start: 0, count: 0 }
const memoryCache = new Map<string, { expires: number; body: string; source: string }>()

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...CORS, ...headers },
  })
}

function withinWindow(window: { start: number; count: number }, limit: number, now: number): boolean {
  if (now - window.start >= 60_000) {
    window.start = now
    window.count = 0
  }
  window.count += 1
  return window.count <= limit
}

async function clientAllowed(env: Env, ip: string, now: number): Promise<boolean> {
  if (env.PER_IP) {
    const { success } = await env.PER_IP.limit({ key: ip })
    if (!success) return false
  }
  let window = clientWindows.get(ip)
  if (!window) {
    if (clientWindows.size > 5_000) clientWindows.clear()
    window = { start: now, count: 0 }
    clientWindows.set(ip, window)
  }
  return withinWindow(window, CLIENT_LIMIT, now)
}

function upstreamUrl(upstream: Upstream, pro: boolean): URL {
  const url = new URL((pro ? PRO_BASE : PUBLIC_BASE) + upstream.path)
  for (const [name, value] of Object.entries(upstream.params)) url.searchParams.set(name, value)
  return url
}

function respond(body: string, upstream: Upstream, source: string, cache: string): Response {
  return new Response(body, {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': `public, max-age=${upstream.ttl}`,
      'x-earshot-source': source,
      'x-earshot-cache': cache,
      'x-earshot-attribution': ATTRIBUTION,
      ...CORS,
    },
  })
}

/** A short, key-free description of an upstream error body. */
function upstreamMessage(body: string): string {
  try {
    const parsed = JSON.parse(body) as { error?: unknown; status?: { error_message?: unknown } }
    const message = parsed.status?.error_message ?? parsed.error
    if (typeof message === 'string') return message.slice(0, 200)
  } catch {
    // not JSON
  }
  return 'CoinGecko returned an error'
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url)
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
    if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405)

    const pro = Boolean(env.COINGECKO_API_KEY)
    if (url.pathname === '/' || url.pathname === '/health') {
      return json({
        ok: true,
        service: 'earshot-proxy',
        upstream: pro ? 'coingecko-pro' : 'coingecko-public',
        attribution: ATTRIBUTION,
      })
    }
    if (!url.pathname.startsWith('/v1/')) return json({ error: 'not_found' }, 404)

    const now = Date.now()
    const ip = request.headers.get('cf-connecting-ip') ?? 'local'
    if (!(await clientAllowed(env, ip, now))) {
      return json({ error: 'rate_limited', message: 'Too many requests. Try again in a minute.' }, 429, {
        'retry-after': '60',
      })
    }

    let upstream: Upstream
    try {
      upstream = resolveRoute(url.pathname.slice('/v1/'.length), url.searchParams)
    } catch (error) {
      if (error instanceof RouteError) return json({ error: 'bad_request', message: error.message }, error.status)
      throw error
    }
    if (upstream.analyst && !pro) {
      return json({ error: 'needs_key', message: 'This data needs the CoinGecko Analyst key.' }, 503)
    }

    const target = upstreamUrl(upstream, pro)
    const source = pro ? 'coingecko-pro' : 'coingecko-public'
    const cacheId = `${source}:${target.pathname}?${target.searchParams.toString()}`

    const remembered = memoryCache.get(cacheId)
    if (remembered && remembered.expires > now) return respond(remembered.body, upstream, remembered.source, 'memory')

    // The Cache API key is a URL that never leaves the Worker; it carries no secret.
    const cacheKey = new Request(`https://cache.earshot-proxy.internal/${encodeURIComponent(cacheId)}`)
    const cached = await caches.default.match(cacheKey)
    if (cached) return respond(await cached.text(), upstream, source, 'edge')

    if (!withinWindow(upstreamWindow, UPSTREAM_LIMIT, now)) {
      return json({ error: 'busy', message: 'The data service is busy. Try again shortly.' }, 503, {
        'retry-after': '30',
      })
    }

    // The keyless public API refuses requests without a descriptive User-Agent.
    const headers: Record<string, string> = { accept: 'application/json', 'user-agent': 'earshot-proxy/0.1' }
    if (pro) headers['x-cg-pro-api-key'] = env.COINGECKO_API_KEY as string
    let response: Response
    try {
      response = await fetch(target.toString(), { headers })
    } catch {
      return json({ error: 'upstream_unreachable', message: 'Could not reach CoinGecko.' }, 502)
    }
    const body = await response.text()
    if (!response.ok) {
      const status = response.status === 404 ? 404 : response.status === 429 ? 503 : 502
      return json({ error: 'upstream', status: response.status, message: upstreamMessage(body) }, status)
    }

    if (memoryCache.size > 2_000) memoryCache.clear()
    memoryCache.set(cacheId, { expires: now + upstream.ttl * 1000, body, source })
    const fresh = respond(body, upstream, source, 'miss')
    ctx.waitUntil(caches.default.put(cacheKey, fresh.clone()))
    return fresh
  },
} satisfies ExportedHandler<Env>
