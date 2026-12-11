# Earshot

**A Solana wallet companion built for TalkBack: hear your balance, hear the chart, hear what you're about to sign.**

Earshot is a native Android app for blind and low-vision people who use Android's TalkBack screen reader. Crypto apps
lean on things a screen reader cannot carry: price charts drawn as pictures, QR codes, and 44-character addresses read
out one letter at a time on the screen you approve a payment from. Earshot turns those into sound, touch and plain
speech, and it reads every send back in full before your wallet signs.

Built for the [Long Tail hackathon](https://superteam.fun/earn/hackathon/long-tail) (Superteam × CoinGecko), Seeker
Mobile Apps track. Everything in this repository was built from 2026-12-10 onwards; the first commit is the untouched
official template.

> Status: in active development for the hackathon. The APK link, demo video and deployed proxy URL are added below
> as they go live.

## What it does

|                           |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Ask**                   | Ask by voice or by typing: "What's my wallet worth?", "How is SOL doing today?", "Play the SOL chart for this week", "Is BONK safe?", "Read my recent transactions", "Send 0.1 SOL to Dana". A small fixed grammar answers instantly, the same way every time — no language model.                                                                                                                                                                                                      |
| **Hear a chart**          | CoinGecko candles become about five seconds of sound: higher price, higher note, gliding left to right, with a click and a vibration on the biggest moves (a short tap for a rise, a longer buzz for a drop). Then a spoken summary: change, high and low and when they happened, biggest move. TalkBack users can also swipe up and down through the chart one point at a time; each point plays its note. Paste any Solana token's address to hear the chart of its most traded pool. |
| **Send, read back first** | Before the wallet opens, Earshot says what you are about to sign, in order: amount in SOL and in dollars at the live price, recipient by contact name or .skr name plus the last four characters spelled out ("ending in 5, capital R, 2, z"), network fee, network. It stops sends the network would reject (not enough SOL, below the rent-exempt minimum for a new account) and asks you to check first-time recipients and large shares of your balance.                            |
| **Practice sign**         | Your wallet signs the same transaction and Earshot does not send it. Lets anyone, including a wallet with zero devnet SOL, hear and approve the full flow safely.                                                                                                                                                                                                                                                                                                                       |
| **Portfolio**             | Your devnet balance valued at the live SOL price, plus an optional watched mainnet address whose every holding is priced by CoinGecko (read only).                                                                                                                                                                                                                                                                                                                                      |
| **Token safety**          | "Is it safe?" reads GeckoTerminal's onchain signals: mint and freeze authority, honeypot flag, top-10 holder share, creator holding, liquidity, trust score — as reasons, never a verdict.                                                                                                                                                                                                                                                                                              |
| **Contacts and QR codes** | Name addresses once, or scan a wallet QR code (plain address or Solana Pay request) with a soft tick every second while the camera looks and a buzz when it finds one.                                                                                                                                                                                                                                                                                                                  |

Every screen is built for TalkBack first: each control has a role, a label and a hint where needed; nothing is
conveyed by colour alone; all text scales with the system font; high contrast (white and yellow on black, WCAG AAA) is
the default. With TalkBack on, Earshot speaks through TalkBack announcements, in the user's own TalkBack voice and
speed; with it off, through the phone's text-to-speech.

## Try it (judges)

1. Install **Fake Wallet** on an Android phone or emulator: `fakewallet-v1-debug.apk` from
   [solana-mobile/mobile-wallet-adapter releases](https://github.com/solana-mobile/mobile-wallet-adapter/releases)
   (v2.2.1 tested).
2. Install the **Earshot APK**: _link added with the first release_.
3. Open Earshot → **Connect wallet** → approve in Fake Wallet.
4. **Ask a question** → type or say "How is SOL doing today?"
5. **Hear a chart** → **Play chart** (turn the volume up).
6. **Contacts** → add a name and any devnet address → **Send to …** → enter `0.01` → **Review** → listen →
   **Practice sign** (works with zero balance) or **Confirm and sign** (needs devnet SOL).
7. **Settings → Verify this wallet** signs a free Sign-In-With-Solana message.

Devnet SOL: devnet's RPC faucet now answers "closed" (HTTP 410), so **Get test SOL** copies your address and opens
[faucet.solana.com](https://faucet.solana.com), which asks for a GitHub sign-in. Practice sign needs no SOL at all.

## How CoinGecko API is used

CoinGecko data drives every answer Earshot speaks. The app never holds an API key: it calls a small Cloudflare Worker
([`proxy/`](proxy)) that forwards an allow-list of routes to the CoinGecko Pro API with the key from the Worker's
secret store, validates every parameter, caches responses and rate-limits each client.

| Feature                                                            | Endpoint (via the proxy)                                          |
| ------------------------------------------------------------------ | ----------------------------------------------------------------- |
| Live prices in answers, portfolio and every send's dollar value    | `/simple/price`                                                   |
| Sonified chart and spoken chart summary                            | `/coins/{id}/ohlc` (24 h: 30-minute candles, 7 d: 4-hour candles) |
| Charts for any Solana token: paste its address on the chart screen | `/onchain/networks/solana/tokens/{address}/ohlcv/{timeframe}`     |
| "Is it safe?": mint/freeze authority, honeypot, holders, GT score  | `/onchain/networks/solana/tokens/{address}/info`                  |
| Liquidity for the safety answer                                    | `/onchain/networks/solana/tokens/{address}`                       |
| Watched mainnet wallet: every holding with USD value               | `/onchain/wallets/{address}/balances`                             |
| Turning a spoken name ("popcat") into a coin                       | `/search`, `/coins/{id}`                                          |

Data is attributed wherever it is shown ("Data provided by CoinGecko", linking to coingecko.com; "On-chain data
provided by GeckoTerminal" where onchain data appears).

Every route above was checked against the live API with the Analyst key on 2026-12-11, through the same parsers the
app uses: [`test/live-proxy.test.ts`](test/live-proxy.test.ts), 7 of 7 passing
([log](docs/verification/2026-12-11-live-proxy.txt)). The same run confirms the mint, decimals and symbol of every
token Earshot can name without a search.

## How Solana Mobile is used

- **Official template.** Scaffolded with `npx solana-mobile@latest create earshot --template expo-kit-minimal`
  (solana-mobile CLI 0.6.0). Connect-and-sign was verified with Fake Wallet before any feature code: the template's
  end-to-end script passed 11 of 11 flows, see
  [`docs/verification/2026-12-10-fakewallet-e2e-template.txt`](docs/verification/2026-12-10-fakewallet-e2e-template.txt).
- **Seeker Connect over Mobile Wallet Adapter** ([`components/seeker-wallet-provider.tsx`](components/seeker-wallet-provider.tsx)):
  authorize and restore, Sign In With Solana (Verify this wallet), `signTransactions` (Practice sign) and
  `signAndSendTransactions` (Send) on devnet. Keys never leave the wallet.
- **Solana RPC** ([`lib/solana.ts`](lib/solana.ts)): balances, fee estimates with `getFeeForMessage`, recipient
  account checks, confirmation, and recent activity parsed into "Sent 0.1 SOL to Dana yesterday at 7 PM".
- **Seeker extras:** `.skr` names resolve both ways with Solana Mobile's
  [`@solana-mobile/skr-domain`](https://www.npmjs.com/package/@solana-mobile/skr-domain) ([`lib/skr.ts`](lib/skr.ts)),
  so a recipient is heard as "dana.skr", not 44 characters; SKR is one tap away on the chart screen.

## Accessibility, measured

`test/a11y-audit.test.tsx` renders all nine screens (including the pre-sign review) and checks every control a
TalkBack user can act on. Result: **74 of 74 controls have an accessible name, a role and a touch target of at least
48 dp** ([`docs/measurement/label-audit.json`](docs/measurement/label-audit.json)). Reproduce with
`WRITE_AUDIT=1 npx vitest run test/a11y-audit.test.tsx`.

## Architecture

```
Android phone                                         Cloudflare Worker (proxy/)
┌───────────────────────────────┐   HTTPS, no key   ┌──────────────────────────┐   key   ┌───────────────┐
│ Earshot (Expo / React Native) │ ────────────────▶ │ allow-list, validation,  │ ──────▶ │ CoinGecko API │
│  speech in/out, sonify, UI    │                   │ cache, per-IP limits     │         └───────────────┘
│  Seeker Connect ── MWA ───────┼──▶ wallet app (Fake Wallet / Seeker) signs
│  Solana RPC (devnet) ─────────┼──▶ balances, fees, sends, history
└───────────────────────────────┘
```

## Build from source

Requirements: Node 22+, JDK 17, Android SDK (platform 37, build-tools 37, NDK 27.1, CMake 3.22.1).

```bash
npm install
cp .env.example .env          # set EXPO_PUBLIC_EARSHOT_PROXY_URL
npm run android               # debug build on a connected device or emulator
npm test                      # unit and accessibility tests
```

On Windows, `plugins/with-short-cmake-object-paths.js` keeps the native build under the 260-character path limit.

Run the proxy locally (no key needed for prices and charts; Analyst-only routes answer 503 without one):

```bash
cd proxy && npm install && npm run dev     # http://127.0.0.1:8787
adb reverse tcp:8787 tcp:8787              # lets a debug build reach it
```

With a key in `proxy/.dev.vars` (git-ignored; see `proxy/.dev.vars.example`),
`LIVE_PROXY=1 npx vitest run test/live-proxy.test.ts` checks every route against the live API.

Deploy it: `npx wrangler deploy`, then `npx wrangler secret put COINGECKO_API_KEY`.

## Privacy and safety

- No API key in the app or the repository; the key lives only in the Worker's secret store.
- Earshot never holds keys and never signs on its own: every transaction goes to your wallet for approval.
- Devnet only for sends: test SOL with no real value. A watched mainnet address is read only.
- No account, no analytics. Spoken questions go to the phone's own speech recognizer; contacts and settings stay on the
  phone.

## License

Apache-2.0 (from the Solana Mobile template).
