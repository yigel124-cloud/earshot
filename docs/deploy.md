# Putting Earshot online

Two things have to exist before judges can use the app: the CoinGecko proxy, and an APK built to talk to it. Both are
built by GitHub from this repository, so nobody needs Node, Wrangler or the Android toolchain on their own computer.
Every step below can be done in a phone's browser. The same steps in Chinese: [`deploy.zh-CN.md`](deploy.zh-CN.md).

The rule that matters: **the CoinGecko key goes into Cloudflare's secret store and nowhere else.** Not into this
repository, not into GitHub's settings, not into a chat, a screenshot or the video. A leaked key disqualifies the
entry.

## What you need

- A CoinGecko API key. The hackathon gives one through its claim form (see the listing; the form closes on 12 December
  2026 at 23:59 UTC).
- A free Cloudflare account.

## 1. Let GitHub deploy to your Cloudflare account

1. Sign up at [dash.cloudflare.com](https://dash.cloudflare.com) and open **Workers & Pages** once. That sets up your
   `workers.dev` address. The **Account ID** is shown on that page; copy it.
2. In Cloudflare, open **My Profile → API Tokens** (or **Manage Account → Account API Tokens**) and select **Create
   Token**. Choose the template **Edit Cloudflare Workers**, keep its defaults, and create it. Copy the token: it is
   shown once.
3. In this repository on GitHub, open **Settings → Secrets and variables → Actions → New repository secret** and add:
   - `CLOUDFLARE_API_TOKEN`: the token from step 2
   - `CLOUDFLARE_ACCOUNT_ID`: the Account ID from step 1

## 2. Deploy the proxy

1. Open **Actions → CoinGecko proxy → Run workflow**.
2. When it finishes, open the run. Its summary shows the proxy's address, like
   `https://earshot-proxy.<your-name>.workers.dev`. Opening `<address>/health` in a browser should show `"ok": true`.

## 3. Give the proxy the CoinGecko key

In Cloudflare: **Workers & Pages → earshot-proxy → Settings → Variables and Secrets → Add**. Choose type **Secret**,
name it `COINGECKO_API_KEY`, paste the key, and deploy. Later deploys keep it.

`<address>/health` now shows `"upstream": "coingecko-pro"`. Without the key the proxy still answers from CoinGecko's
public API, within tight limits, and the watched-wallet route answers `needs_key`.

## 4. Build the APK

1. In this repository, open **Settings → Secrets and variables → Actions → Variables → New repository variable** and
   add `EARSHOT_PROXY_URL` with the address from step 2. It is a variable, not a secret: the address is built into the
   APK and is public anyway.
2. Open **Actions → Android APK → Run workflow**. To publish, type a release name such as `v1.0.0`; leave it empty to
   only build.
3. The build takes about 20 to 30 minutes. With a release name, the APK appears under **Releases**; otherwise download
   it from the run's page under **Artifacts**.

The workflow also builds on every push to `main` that touches the app, so the latest APK is always on the newest run.
It fails rather than publish if anything that looks like a CoinGecko key is found inside the APK.

## After that

- Put the release link, the proxy address and real screenshots into the README, and fill in `docs/submission.md`.
- Walk through [`device-checklist.md`](device-checklist.md) on a phone with the release APK.
- To check every CoinGecko route against the live proxy from a computer:
  `EXPO_PUBLIC_EARSHOT_PROXY_URL=<address> LIVE_PROXY=1 npx vitest run test/live-proxy.test.ts`.

## Doing it by hand instead

On a computer with Node 22: `cd proxy && npm install && npx wrangler login && npx wrangler deploy`, then
`npx wrangler secret put COINGECKO_API_KEY`. For the APK, see "Build from source" in the README.
