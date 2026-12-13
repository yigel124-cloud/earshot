# Earshot

**A Solana wallet companion you can use by ear, by touch and without colour: hear your balance, hear the chart, hear
what you are about to sign, hear the money arrive.**

Earshot is a native Android app for people who are blind or have low vision and use Android's TalkBack screen reader,
and for people who do not see every colour. Crypto apps lean on things these users cannot rely on: price charts drawn
as pictures, rising and falling shown as green and red, QR codes, and 44-character addresses on the screen you approve
a payment from. Earshot turns those into sound, touch, shape and plain speech, checks every send before your wallet
signs, and tells you the moment a payment lands.

Built for the [Long Tail hackathon](https://superteam.fun/earn/hackathon/long-tail) (Superteam × CoinGecko), Seeker
Mobile Apps track. Everything in this repository was built from 2026-12-10 onwards; the first commit is the untouched
official template.

[![Android APK](https://github.com/yigel124-cloud/earshot/actions/workflows/apk.yml/badge.svg)](https://github.com/yigel124-cloud/earshot/actions/workflows/apk.yml)
[![CoinGecko proxy](https://github.com/yigel124-cloud/earshot/actions/workflows/proxy.yml/badge.svg)](https://github.com/yigel124-cloud/earshot/actions/workflows/proxy.yml)

> Status: **[v1.0.0 is released](https://github.com/yigel124-cloud/earshot/releases/tag/v1.0.0)**, with an APK built
> by GitHub against the deployed proxy. **[Watch the Android demo on YouTube (2:52)](https://youtube.com/shorts/2gxCMiI_aCM).**
> Unit tests, both audits, the type check and lint pass. Device-specific checks are listed in
> [`docs/device-checklist.md`](docs/device-checklist.md).

## Demo

[**Watch Earshot — Accessible Solana Wallet | Long Tail Demo**](https://youtube.com/shorts/2gxCMiI_aCM)

For a zero-balance wallet, **Practice sign** requests a real wallet signature but does not broadcast the transaction.
It does not produce a confirmed transfer or move funds. Actual devnet sends use **Confirm and sign** and require
sufficient test SOL.

## Screen previews

<p>
  <img src="docs/images/preview-home.png" width="48%" alt="Home screen on black: the wallet's balance, $86.63, as one large figure with a Hear it button beside it, then Send and Receive, and rows for Hear a chart, Ask and Settings." />
  <img src="docs/images/preview-chart.png" width="48%" alt="SOL chart: hollow blue candles rose and solid orange candles fell. Four corner brackets hold the point being read, and a dotted line runs from them to a mark on a graduated scale at the right." />
</p>
<p>
  <img src="docs/images/preview-review.png" width="48%" alt="Check before you sign: amount, recipient, fee and price listed between two rules, then a notice with a cross that says Cannot send, because the address ends like a contact's but is a different address. The Confirm and sign button is greyed out." />
  <img src="docs/images/preview-signals.png" width="48%" alt="Signals guide: a list where Up is a triangle pointing up, Down a triangle pointing down, Unchanged a flat bar, Done a tick in a circle and Received an arrow into a tray, each with its vibration rhythm written out." />
</p>

_These four are rendered from the app's own screens in a browser preview, with sample data. See the linked Android
demo above for the recorded app walkthrough._

## What it does

|                                 |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Send, checked first**         | Enter the amount in SOL or in dollars. Before the wallet opens, Earshot reads back what you are about to sign, in order: amount in SOL and dollars, recipient, network fee, what will be left, and the CoinGecko price it used and when. It stops sends the network would reject, and it stops an address that begins or ends like one of your contacts without being it, because a look-alike would sound right when only the last four characters are read. A name inside a QR code is never read as if it were one of your contacts. The wallet is then asked to sign exactly the amount that was read out: a dollar amount is converted once, at the review. |
| **Practice sign**               | Your wallet signs the same transaction and Earshot does not send it. Anyone, including a wallet with zero devnet SOL, can hear and approve the whole flow safely.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **A receipt you can trust**     | After signing: sent to the network, then confirmed, failed or not confirmed yet. Each has its own shape, sound and vibration, and Earshot says not to send again while the outcome is unknown. Once the wallet has sent, a lost connection is reported as not confirmed yet, never as nothing signed. A second identical send within two minutes is questioned.                                                                                                                                                                                                                                                                                                  |
| **Receive, and hear it arrive** | Your address as a QR code drawn in the app, to copy, to share, or to hear (first and last four characters, or every character). When the balance goes up, on any screen, Earshot plays the arrival signal and says how much came and what it is worth at the live price.                                                                                                                                                                                                                                                                                                                                                                                         |
| **Hear and see a chart**        | CoinGecko candles become about five seconds of sound: higher price, higher note, with a click and a vibration on the biggest moves, then a spoken summary. On screen the candles are hollow when the price rose and solid when it fell, so the chart reads the same in greyscale. Drag a finger across it, or swipe up and down with TalkBack, to hear and read one point at a time. Paste any Solana token's address to chart its most traded pool.                                                                                                                                                                                                             |
| **Ask**                         | By voice or by typing: "What's my wallet worth?", "How is SOL doing today?", "Play the SOL chart for this week", "Is BONK safe?", "Send 0.1 SOL to Dana", "Show my address". A small fixed grammar answers instantly, the same way every time. No language model.                                                                                                                                                                                                                                                                                                                                                                                                |
| **Balances and activity**       | Your devnet balance at the live SOL price, your last transactions as received, sent or failed, and an optional watched mainnet wallet (your own with one tap) whose every holding is priced by CoinGecko. Read only.                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **Token check**                 | Reads GeckoTerminal's onchain data: mint and freeze authority, honeypot flag, top-10 holder share, creator holding, liquidity, trust score. It gives reasons, never a verdict and never a tick, and names what the data does not say instead of treating a gap as good news.                                                                                                                                                                                                                                                                                                                                                                                     |
| **Contacts, .skr and QR codes** | Name addresses once, use Seeker `.skr` names, or scan a wallet QR code with a soft tick every second while the camera looks and a buzz when it finds one. A code that asks for a token Earshot cannot send is refused, not filled in as SOL.                                                                                                                                                                                                                                                                                                                                                                                                                     |

## One signal, four ways

Everything Earshot has to tell you is a signal, and every signal is carried by a shape, a word, a sound and a
vibration at once. Colour is added for people who see it and is never the only carrier. The same signal therefore
reaches someone who cannot see the screen, someone who sees it without colour, someone who cannot hear the phone, and
someone who has it in a pocket. **Settings → Signals guide** lets you try each one.

| Signal    | Shape                       | Vibration          | Sound                 |
| --------- | --------------------------- | ------------------ | --------------------- |
| Up        | triangle pointing up        | short              | two rising notes      |
| Down      | triangle pointing down      | medium             | two falling notes     |
| Unchanged | flat bar                    | none               | none                  |
| Done      | tick in a circle            | short short        | C to G                |
| Received  | arrow down into a tray      | short short medium | four rising notes     |
| Sent      | arrow up out of a tray      | short short short  | one note              |
| Waiting   | empty ring                  | none               | none                  |
| Check     | diamond with an exclamation | medium medium      | the same note twice   |
| Stop      | square with a cross         | long long          | two low falling notes |
| Unknown   | ring with a question mark   | none               | none                  |

The table lives in [`lib/signals.ts`](lib/signals.ts); [`lib/signals.test.ts`](lib/signals.test.ts) fails if two
signals ever share a shape, a word or a vibration rhythm.

## How it looks, and why

Black, bone and ash. The interface has no hue of its own, so the only colours on a screen are the ones that mean
something: blue for up, done and received, orange for down, yellow for a check, rose for a stop. Each of those also has
its shape and its word.

The form of a thing says what it is. A rounded button does something, and one per screen is filled. A row ending in ›
goes somewhere. Facts to read sit between two rules. A box is Earshot telling you something, or a place to type.

Type is [Atkinson Hyperlegible Next](https://www.brailleinstitute.org/freefont/), developed by the Braille Institute
with Applied Design Works for readers with low vision: its zero is slashed so an amount cannot be misread, and
look-alike letters are drawn apart.
Addresses are set in its Mono, in groups of four, because they are compared character by character. Both are under the
SIL Open Font License; the files and licences are in [`assets/fonts`](assets/fonts).

The chart is drawn as an instrument. The point being read is held in four corner brackets, the way a screen reader
frames what it is speaking, and a dotted line carries its price across to a graduated scale.

Three palettes share one layout: **Dark**, the default; **Maximum contrast**, white and yellow on black with every
outline twice as thick; and **Light**. Text follows the system font size in all three.

## Try it (judges)

1. Install **Fake Wallet** on an Android phone or emulator: `fakewallet-v1-debug.apk` from
   [solana-mobile/mobile-wallet-adapter releases](https://github.com/solana-mobile/mobile-wallet-adapter/releases)
   (v2.2.1 tested).
2. Install the **Earshot APK**:
   [earshot-v1.0.0.apk](https://github.com/yigel124-cloud/earshot/releases/download/v1.0.0/earshot-v1.0.0.apk)
   (97 MB, for arm64 phones and x86_64 emulators, signed with the debug key).
3. Open Earshot → **Connect wallet** → approve in Fake Wallet, then tap **Hear it** next to the balance.
4. **Hear a chart** → **Play chart** (turn the volume up), then drag a finger across the candles.
5. **Send** → **Contacts** → add a name and any devnet address → back → choose the contact → amount `0.01`, or switch
   to US dollars and enter `1` → **Review** → listen → **Practice sign** (works with zero balance) or **Confirm and
   sign** (needs devnet SOL).
6. **Receive** → **Get test SOL**, and keep the screen open: Earshot announces the arrival.
7. **Ask** → tap an example, or say "How is SOL doing today?"
8. **Settings → Signals guide** → tap a signal, then switch the colour vision preview to Deutan or No colour.
   **Settings → Colours** switches between Dark, Maximum contrast and Light.

To see the look-alike check: save a contact, then try to send to an address that shares its last four characters.

Devnet SOL: devnet's RPC faucet now answers "closed" (HTTP 410), so **Get test SOL** copies your address and opens
[faucet.solana.com](https://faucet.solana.com), which asks for a GitHub sign-in. Practice sign needs no SOL at all.

## How CoinGecko API is used

CoinGecko supplies the market prices, chart candles, token signals and watched-wallet valuations that Earshot speaks or shows. Solana balances, network fees and transaction status come from RPC. The app never holds an API key: it calls a small
Cloudflare Worker ([`proxy/`](proxy)) that forwards an allow-list of routes to the CoinGecko Pro API with the key from
the Worker's secret store, validates every parameter, caches responses and rate-limits each client.

| Feature                                                                                                           | Endpoint (via the proxy)                                          |
| ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Live prices: answers, balances, sends typed in dollars, every send's dollar value and its "price used" time stamp | `/simple/price` (with `last_updated_at`)                          |
| What an arriving payment is worth, said aloud as it lands                                                         | `/simple/price`                                                   |
| Sonified chart, hollow and solid candles, spoken chart summary                                                    | `/coins/{id}/ohlc` (24 h: 30-minute candles, 7 d: 4-hour candles) |
| Charts for any Solana token: paste its address on the chart screen                                                | `/onchain/networks/solana/tokens/{address}/ohlcv/{timeframe}`     |
| Token check: mint/freeze authority, honeypot, holders, GT score                                                   | `/onchain/networks/solana/tokens/{address}/info`                  |
| Liquidity for the token check                                                                                     | `/onchain/networks/solana/tokens/{address}`                       |
| Watched mainnet wallet: every holding with USD value and 24-hour change                                           | `/onchain/wallets/{address}/balances`                             |
| Turning a spoken name ("popcat") into a coin                                                                      | `/search`, `/coins/{id}`                                          |

Data is attributed wherever it is shown ("Data provided by CoinGecko", linking to coingecko.com; "On-chain data
provided by GeckoTerminal" where onchain data appears).

Every route above was checked against the live API with the Analyst key on 2026-12-11, through the same parsers the
app uses: [`test/live-proxy.test.ts`](test/live-proxy.test.ts), 7 of 7 passing
([log](docs/verification/2026-12-11-live-proxy.txt)). The same run confirms the mint, decimals and symbol of every
token Earshot can name without a search.

The deployed proxy is at `https://earshot-proxy.yigel124.workers.dev` (`/health` shows whether it is using the key).
The same seven checks ran against it on 2026-12-12 UTC: 7 of 7 passing, after the watched-wallet route failed once on
its first, uncached call ([log](docs/verification/2026-12-12-live-proxy-deployed.txt)).

## How Solana Mobile is used

- **Official template.** Scaffolded with `npx solana-mobile@latest create earshot --template expo-kit-minimal`
  (solana-mobile CLI 0.6.0). Connect-and-sign was verified with Fake Wallet before any feature code: the template's
  end-to-end script passed 11 of 11 flows, see
  [`docs/verification/2026-12-10-fakewallet-e2e-template.txt`](docs/verification/2026-12-10-fakewallet-e2e-template.txt).
- **Seeker Connect over Mobile Wallet Adapter** ([`components/seeker-wallet-provider.tsx`](components/seeker-wallet-provider.tsx)):
  authorize and restore, `signTransactions` (Practice sign) and `signAndSendTransactions` (Send) on devnet. Keys never
  leave the wallet.
- **Solana RPC** ([`lib/solana.ts`](lib/solana.ts)): balances, fee estimates with `getFeeForMessage`, recipient
  account checks, confirmation as confirmed, failed or timed out, the balance watch behind the arrival signal, and
  recent activity parsed into "Sent 0.1 SOL to Dana yesterday at 7 PM".
- **Seeker extras:** `.skr` names resolve both ways with Solana Mobile's
  [`@solana-mobile/skr-domain`](https://www.npmjs.com/package/@solana-mobile/skr-domain) ([`lib/skr.ts`](lib/skr.ts)),
  so a recipient is heard as "dana.skr", not 44 characters, and your own `.skr` name is shown and shared on Receive;
  SKR is one tap away on the chart screen.
- **Only on a phone:** the speaker, the vibration motor, the touch screen as a chart you drag across, the camera for
  QR codes, the microphone for questions, TalkBack, and the wallet app on the same device.

## Accessibility, measured

Two audits run with the tests. Both are reproducible, and both write their raw numbers to
[`docs/measurement/`](docs/measurement).

**Screen reader.** [`test/a11y-audit.test.tsx`](test/a11y-audit.test.tsx) renders all ten screens and the pre-sign
review, and checks every control a TalkBack user can act on. Result: **109 of 109 controls have an accessible name, a
role and a touch target of at least 48 dp** ([`label-audit.json`](docs/measurement/label-audit.json)). The
chart is one adjustable control for touch and for TalkBack.

**Colour vision.** [`test/colour-audit.test.ts`](test/colour-audit.test.ts) checks all three palettes for typical
vision and for protanopia, deuteranopia, tritanopia and achromatopsia, simulated with Machado, Oliveira and Fernandes
(2009) at full severity ([`lib/colour.ts`](lib/colour.ts)). Results, worst case over all five kinds of vision, from
[`colour-audit.json`](docs/measurement/colour-audit.json):

|                                                       | Dark  | Maximum contrast | Light | Required                    |
| ----------------------------------------------------- | ----- | ---------------- | ----- | --------------------------- |
| Text against its background                           | 8.5:1 | 8.5:1            | 9.3:1 | 7:1 (AAA); Light 4.5:1 (AA) |
| Signal colours against the surfaces they are drawn on | 7.4:1 | 7.3:1            | 4.8:1 | the same                    |
| Outlines and rules                                    | 3.5:1 | 17.9:1           | 3.8:1 | 3:1; Maximum contrast 7:1   |
| Signal colours that can stand in for each other       | 13.5  | 13.5             | 15.1  | 12 in OKLab distance        |

- The last row is for typical vision and the three dichromacies: up and down; done, check and stop. A just-noticeable
  difference is about 2.
- Rising is blue and falling is orange. A common chart red and green (#D32F2F, #2E7D32) are 29.2 apart for typical
  vision and 6.7 under simulated deuteranopia; Earshot's blue and orange are 26.3 and 24.1.
- Without any colour, signals differ only by lightness, which is not enough to rely on. That is why every signal has
  its own shape and word.

These are simulations and automated checks, not tests with blind or colour-blind people. Text also follows the system
font size; the layouts were checked in a browser preview at a width equivalent to 160 % text, and still need checking on
a phone.

Reproduce with `WRITE_AUDIT=1 npx vitest run test/a11y-audit.test.tsx test/colour-audit.test.ts`.

## Architecture

```
Android phone                                         Cloudflare Worker (proxy/)
┌───────────────────────────────┐   HTTPS, no key   ┌──────────────────────────┐   key   ┌───────────────┐
│ Earshot (Expo / React Native) │ ────────────────▶ │ allow-list, validation,  │ ──────▶ │ CoinGecko API │
│  speech in/out, signals, UI   │                   │ cache, per-IP limits     │         └───────────────┘
│  Seeker Connect ── MWA ───────┼──▶ wallet app (Fake Wallet / Seeker) signs
│  Solana RPC (devnet) ─────────┼──▶ balances, fees, sends, arrivals, history
└───────────────────────────────┘
```

- `app/`: ten screens. `components/`: the accessible controls ([`ui.tsx`](components/ui.tsx)), the signal shapes
  ([`glyph.tsx`](components/glyph.tsx)), the chart ([`price-chart.tsx`](components/price-chart.tsx)), the QR code
  ([`qr-code.tsx`](components/qr-code.tsx)) and the arrival watcher.
- `lib/`: logic as pure functions with tests: the question grammar, the pre-sign summary and receipt
  ([`presign.ts`](lib/presign.ts)), signals, sonification, chart geometry, the QR encoder ([`qr.ts`](lib/qr.ts), whose
  output an independent decoder reads back in the tests) and colour maths.
- No icon font, image or SVG library: shapes, candles, the chart's brackets and scale, and the QR code are drawn from
  plain views, so nothing native was added to the official template for them. The typefaces are embedded by the
  template's own `expo-font` plugin ([`app.json`](app.json)); colours, type and spacing live in
  [`constants/theme.ts`](constants/theme.ts).

## Build from source

Requirements: Node 22+, JDK 17, Android SDK (platform 37, build-tools 37, NDK 27.1, CMake 3.22.1).

```bash
npm install
cp .env.example .env          # set EXPO_PUBLIC_EARSHOT_PROXY_URL
npm run android               # debug build on a connected device or emulator
npm test                      # unit tests and both audits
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

Both the proxy and the APK can also be built by GitHub, with nothing installed locally:
[`docs/deploy.md`](docs/deploy.md) has the steps, and the workflows are in [`.github/workflows`](.github/workflows).

## Privacy and safety

- No API key in the app or the repository; the key lives only in the Worker's secret store.
- Earshot never holds keys and never signs on its own: every transaction goes to your wallet for approval.
- Devnet only for sends: test SOL with no real value. A watched mainnet address is read only.
- Earshot sends SOL only. It does not buy, sell or swap, and it shows no profit or loss.
- No account, no analytics. Spoken questions go to the phone's own speech recognizer; contacts and settings stay on the
  phone.

## Team

- [@Ggagagqmdk](https://x.com/Ggagagqmdk)
- [@Stella49377834](https://x.com/Stella49377834)
- [@XDavid796994](https://x.com/XDavid796994)
- [@yin_yiping](https://x.com/yin_yiping)

## License

Apache-2.0 (from the Solana Mobile template).
