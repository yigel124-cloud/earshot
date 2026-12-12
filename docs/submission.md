# Earshot — Long Tail submission drafts (Seeker Mobile Apps)

Listing: https://superteam.fun/earn/listing/long-tail-seeker-mobile-apps-with-coingecko-data
Deadline: 2026-12-15 23:59:59 UTC (15:59:59 PT). The submitter fills in the form on Earn.

Items marked **TODO** depend on the repo, release, video or team details.

## "Link to your submission"

https://github.com/yigel124-cloud/earshot/releases/tag/v1.0.0

(If a later version is released before the deadline, use its page instead.)

## 1. Public GitHub repository

https://github.com/yigel124-cloud/earshot

## 2. Link to your installable APK (a GitHub release works)

https://github.com/yigel124-cloud/earshot/releases/download/v1.0.0/earshot-v1.0.0.apk

## 3. Demo video, up to 3 minutes (YouTube, Loom or X), viewable by anyone with the link, showing the wallet flow

**TODO:** unlisted YouTube link (≤ 3:00).

## 4. Project name and one-line pitch

Earshot: a Solana wallet companion you can use by ear, by touch and without colour — hear your balance, hear the
chart, hear what you're about to sign, hear the money arrive.

## 5. What role does Coingecko API play in your project?

CoinGecko data is every number Earshot speaks or shows. Live prices (/simple/price) give each balance and each send
its dollar value, let a send be typed in dollars, put a "price used" time stamp on the pre-sign check, and value a
payment the moment it arrives ("Received 0.5 SOL, worth about $28.88"). Coin OHLC (/coins/{id}/ohlc) and onchain token
OHLCV become the chart twice over: as five seconds of sound with clicks and vibrations on the biggest moves, and as
candles that are hollow when the price rose and solid when it fell, so they read the same without colour. Onchain
token info and token data (mint and freeze authority, honeypot flag, holder concentration, creator holding, liquidity,
GT score) answer "Is this token safe?" with reasons, and name what the data does not say. The Analyst wallet balances
endpoint values a watched mainnet wallet holding by holding, and /search turns a spoken token name into a coin. All
calls go through our own Cloudflare Worker, which holds the key, allow-lists routes, validates parameters, caches and
rate-limits; no key ships in the APK. Data is attributed on every screen that shows it.

## 6. How does your app use Solana (Mobile Wallet Adapter or Seeker Connect)?

Earshot started from the official `expo-kit-minimal` template (`npx solana-mobile@latest create`) and uses Seeker
Connect over Mobile Wallet Adapter for everything it signs, on devnet: authorize and restore, signTransactions
("Practice sign": the wallet signs a transfer that Earshot reads back but does not send) and signAndSendTransactions (a
real SOL transfer, after a spoken pre-sign check of amount, dollar value, recipient, fee, what is left and warnings,
including a stop on look-alike addresses). Over Solana RPC it reads balances, fees (getFeeForMessage), recipient
accounts and recent activity, tells a confirmed send from a failed or unconfirmed one, and watches the balance so it
can announce an arriving payment. It resolves .skr names in both directions with Solana Mobile's skr-domain library so
recipients are heard by name, and it draws the wallet's address as a QR code for Receive. Connect-and-sign was
verified with Fake Wallet before any feature code (11/11 template end-to-end flows; log in docs/verification).

## 7. Team members' X handles

@Stella49377834 (the only handle so far; add teammates' handles here if anyone joins. Never invent handles.)

## 8. Any feedback on building with Coingecko API? (optional)

- Onchain token info is excellent for accessibility: one call gives every safety signal we read aloud (mint and freeze
  authority, honeypot flag, holder distribution, creator holding, GT score).
- The Analyst wallet balances endpoint is the easiest way we found to value any wallet: `total_holdings` and
  `total_value_usd` cover every token even when the page lists only the top 50, which lets a voice app say "1.49
  billion dollars in 3,153 tokens" and then read the largest five.
- Numbers arrive as strings, and `total_reserve_in_usd` can carry over a hundred decimal places; flags such as
  `mint_authority` are "yes" / "no" / "unknown" strings rather than booleans. Typed numbers and booleans in the
  schema would save every client a parsing layer.
- Coin OHLC comes oldest first and onchain OHLCV newest first; one order (or an `order` parameter) would avoid bugs.
- /coins/{id}/ohlc chooses granularity from `days` (30-minute candles for 1 day, 4-hour for 7 days), which suits a
  five-second sound; documenting the exact candle counts per range would help.
- The keyless public API rejects requests without a descriptive User-Agent and rate-limits after a handful of calls;
  a clearer error body for both would save time during setup.

## X post draft (the submitter posts it from the X account linked to their Earn profile)

> Earshot: a Solana wallet companion you can use by ear, by touch and without colour.
>
> Hear your balance. Hear the chart, or read it without red and green. Hear exactly what you're about to sign before
> your wallet opens. Hear the money arrive.
>
> Built for blind, low-vision and colour-blind crypto users, on Seeker Connect + MWA, with @coingecko_api data at its
> core. @solanamobile @superteam
>
> TODO: video link
