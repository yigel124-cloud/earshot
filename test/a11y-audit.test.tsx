// Accessibility audit of every screen. Renders each one with the real components (only the
// wallet transport, the network and native audio/speech/camera modules are replaced) and checks
// every control a TalkBack user can act on, including the chart, which is one adjustable
// control for touch and for TalkBack:
//
//   - it has an accessible name (accessibilityLabel, or text inside it),
//   - it has a role, so TalkBack says "button", "link", "radio button" and so on,
//   - it declares a touch target of at least 48 dp (Android's minimum).
//
// `WRITE_AUDIT=1 npx vitest run test/a11y-audit.test.tsx` also writes the per-screen counts to
// docs/measurement/label-audit.json.

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render } from '@testing-library/react-native'
import { writeFileSync } from 'node:fs'
import { PropsWithChildren, ReactElement } from 'react'
import { StyleSheet, View } from 'react-native'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { StoreProvider } from '@/lib/store'

const ME = '8uVuUez2AiRnDa44LxF2H6a8G2fTwfrCKYx7L5xp9W5u'
const DANA = '8tGaEo4DvWhmtWzDEgbWX673tgR6M3hW7xa2qHxG5R2z'

const router = { push: vi.fn(), back: vi.fn(), replace: vi.fn(), dismissTo: vi.fn(), canGoBack: () => true }
let params: Record<string, string> = {}

vi.mock('expo-router', () => ({
  useRouter: () => router,
  useLocalSearchParams: () => params,
  Stack: () => null,
}))
vi.mock('expo-speech', () => ({ speak: vi.fn(), stop: vi.fn(async () => undefined) }))
vi.mock('expo-speech-recognition', () => ({
  ExpoSpeechRecognitionModule: {
    isRecognitionAvailable: () => true,
    requestPermissionsAsync: async () => ({ granted: true }),
    start: vi.fn(),
    stop: vi.fn(),
  },
  useSpeechRecognitionEvent: () => undefined,
}))
vi.mock('expo-audio', () => ({ createAudioPlayer: vi.fn(), setAudioModeAsync: vi.fn(async () => undefined) }))
vi.mock('expo-file-system', () => ({ File: vi.fn(), Paths: { cache: {} } }))
vi.mock('expo-camera', () => ({
  CameraView: () => null,
  useCameraPermissions: () => [{ granted: true }, vi.fn()],
}))
vi.mock('expo-constants', () => ({ default: { expoConfig: { version: '1.0.0' } } }))
vi.mock('@react-native-clipboard/clipboard', () => ({ default: { getString: async () => '', setString: vi.fn() } }))
vi.mock('@solana-mobile/skr-domain', () => ({
  getPrimarySkrDomain: async () => null,
  normalizeSkrName: (name: string) => name.replace(/\.skr$/, ''),
  resolveSkrDomain: async () => null,
}))
vi.mock('@/components/seeker-wallet-provider', () => ({
  useSeekerWallet: () => ({
    account: { address: ME, label: 'fakewallet account 0' },
    chain: 'solana:devnet',
    client: {},
    connect: vi.fn(),
    disconnect: vi.fn(async () => undefined),
    signIn: vi.fn(),
    sendTransactions: vi.fn(),
    signTransactions: vi.fn(),
    signMessages: vi.fn(),
  }),
}))
vi.mock('@/lib/solana', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/solana')>()),
  getBalanceLamports: async (_client: unknown, owner: string) => (owner === ME ? 1_500_000_000 : 2_000_000),
  estimateTransferFee: async () => 5000,
}))
const HOUR = 3_600_000
vi.mock('@/lib/coingecko', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/coingecko')>()),
  getPrices: async () => ({ solana: { usd: 57.75, change24h: -5.1, updatedAt: Date.now() } }),
  getCoinCandles: async () =>
    [60.9, 61.2, 60.1, 59.5, 58.2, 57.75].map((c, i) => ({ t: Date.now() - (6 - i) * HOUR, o: c, h: c, l: c, c })),
  getWalletBalances: async () => ({ totalUsd: 100, tokenCount: 0, holdings: [] }),
}))

import AskScreen from '@/app/ask'
import ChartScreen from '@/app/chart'
import ContactsScreen from '@/app/contacts'
import HomeScreen from '@/app/index'
import PortfolioScreen from '@/app/portfolio'
import ReceiveScreen from '@/app/receive'
import ScanScreen from '@/app/scan'
import SendScreen from '@/app/send'
import SettingsScreen from '@/app/settings'
import SignalsScreen from '@/app/signals'

type Node = {
  type: string
  props: Record<string, unknown>
  children: (Node | string)[]
  queryAll: (predicate: (node: Node) => boolean) => Node[]
}

interface Finding {
  name: string
  role: string | null
  minSize: number | null
  problems: string[]
}

function textOf(node: Node): string {
  return node.children
    .map((child) => (typeof child === 'string' ? child : textOf(child)))
    .join(' ')
    .trim()
}

function interactive(node: Node): boolean {
  // Scroll containers take touches too, but they are not controls.
  if (/ScrollView/.test(node.type)) return false
  const p = node.props
  return (
    typeof p.onClick === 'function' ||
    typeof p.onResponderRelease === 'function' ||
    /TextInput/.test(node.type) ||
    p.accessibilityRole === 'adjustable'
  )
}

function audit(container: Node): Finding[] {
  return container.queryAll(interactive).map((node) => {
    const p = node.props
    const isInput = /TextInput/.test(node.type)
    const name = String(p.accessibilityLabel ?? '').trim() || (isInput ? '' : textOf(node))
    const role = isInput ? 'edit text' : ((p.accessibilityRole as string | undefined) ?? null)
    const style = StyleSheet.flatten(p.style as never) as { minHeight?: number; height?: number } | undefined
    const minSize = Math.max(Number(style?.minHeight ?? 0), Number(style?.height ?? 0)) || null
    const problems: string[] = []
    if (p.accessible === false) problems.push('not focusable')
    if (!name) problems.push('no accessible name')
    if (!role) problems.push('no role')
    if (minSize === null || minSize < 48) problems.push(`touch target ${minSize ?? 'undeclared'}`)
    return { name, role, minSize, problems }
  })
}

const results: Record<
  string,
  { controls: number; named: number; withRole: number; target48: number; findings: Finding[] }
> = {}

function Wrapper({ children }: PropsWithChildren) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return (
    <QueryClientProvider client={client}>
      <StoreProvider>
        <View>{children}</View>
      </StoreProvider>
    </QueryClientProvider>
  )
}

async function screenAudit(
  name: string,
  element: ReactElement,
  ready?: string | RegExp,
  act?: (screen: Awaited<ReturnType<typeof render>>) => Promise<void>,
) {
  const screen = await render(element, { wrapper: Wrapper })
  // Button texts are hidden from TalkBack inside their labelled button, so wait on labels.
  if (ready) await screen.findAllByLabelText(ready, { exact: false }, { timeout: 4000 })
  if (act) await act(screen)
  const findings = audit(screen.container as unknown as Node)
  results[name] = {
    controls: findings.length,
    named: findings.filter((f) => !f.problems.includes('no accessible name')).length,
    withRole: findings.filter((f) => !f.problems.includes('no role')).length,
    target48: findings.filter((f) => !f.problems.some((p) => p.startsWith('touch target'))).length,
    findings,
  }
  await screen.unmount()
  return findings
}

beforeEach(() => {
  params = {}
})

afterAll(() => {
  if (process.env.WRITE_AUDIT) {
    const total = Object.values(results).reduce(
      (sum, r) => ({
        controls: sum.controls + r.controls,
        named: sum.named + r.named,
        withRole: sum.withRole + r.withRole,
        target48: sum.target48 + r.target48,
      }),
      { controls: 0, named: 0, withRole: 0, target48: 0 },
    )
    writeFileSync(
      'docs/measurement/label-audit.json',
      `${JSON.stringify({ generatedBy: 'test/a11y-audit.test.tsx', screens: Object.keys(results).length, total, results }, null, 2)}\n`,
    )
  }
})

describe('every control is named, has a role and a 48 dp target', () => {
  it.each([
    ['Home', <HomeScreen key="home" />, 'Hear a chart'],
    ['Ask', <AskScreen key="ask" />, 'What can I ask'],
    ['Chart', <ChartScreen key="chart" />, 'Play chart'],
    ['Portfolio', <PortfolioScreen key="portfolio" />, 'Recent activity'],
    ['Receive', <ReceiveScreen key="receive" />, 'Hear my address'],
    ['Contacts', <ContactsScreen key="contacts" />, 'Save contact'],
    ['Scan', <ScanScreen key="scan" />, 'Cancel'],
    ['Settings', <SettingsScreen key="settings" />, 'Signals guide'],
    ['Signals guide', <SignalsScreen key="signals" />, 'Money arrived'],
    ['Send', <SendScreen key="send" />, 'Review'],
  ] as const)('%s', async (name, element, ready) => {
    const findings = await screenAudit(name, element, ready)
    expect(findings.length).toBeGreaterThan(0)
    expect(findings.filter((f) => f.problems.length)).toEqual([])
  })

  it('Send review (the pre-sign summary)', async () => {
    params = { to: 'Dana' }
    const findings = await screenAudit('Send review', <SendScreen />, 'Review', async (screen) => {
      await fireEvent.changeText(screen.getByLabelText('Address or .skr name'), DANA)
      await fireEvent.changeText(screen.getByLabelText('Amount in SOL'), '0.1')
      await fireEvent.press(screen.getByRole('button', { name: /^Review/ }))
      await screen.findByRole('header', { name: 'Check before you sign' }, { timeout: 4000 })
    })
    expect(findings.map((f) => f.name)).toEqual(expect.arrayContaining(['Confirm and sign', 'Hear it again']))
    expect(findings.filter((f) => f.problems.length)).toEqual([])
  })
})
