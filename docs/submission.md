# Earshot — Long Tail submission drafts (Seeker Mobile Apps)

Listing: https://superteam.fun/earn/listing/long-tail-seeker-mobile-apps-with-coingecko-data
Deadline: 2026-12-15 23:59:59 UTC (15:59:59 PT). The submitter fills in the form on Earn.

Items marked **TODO** depend on the repo, release, video or team details.

## "Link to your submission"

**TODO:** the GitHub release page with the APK, e.g. `https://github.com/WaydeWan/earshot/releases/tag/v1.0.0`

## 1. Public GitHub repository

**TODO:** `https://github.com/WaydeWan/earshot`

## 2. Link to your installable APK (a GitHub release works)

**TODO:** `https://github.com/WaydeWan/earshot/releases/download/v1.0.0/earshot-1.0.0.apk`

## 3. Demo video, up to 3 minutes (YouTube, Loom or X), viewable by anyone with the link, showing the wallet flow

**TODO:** unlisted YouTube link (≤ 3:00).

## 4. Project name and one-line pitch

Earshot: a Solana wallet companion built for TalkBack — hear your balance, hear the chart, hear what you're about to
sign.

## 5. What role does Coingecko API play in your project?

CoinGecko data is what Earshot speaks. Live prices (/simple/price) give every balance and every send its dollar value.
Coin OHLC (/coins/{id}/ohlc) and onchain token OHLCV become the sonified chart — a five-second pitch sweep with clicks
and vibrations on the biggest moves — and its spoken summary (change, high, low, biggest move, when). Onchain token info
and token data (mint and freeze authority, honeypot flag, holder concentration, creator holding, liquidity, GT score)
answer "Is this token safe?" with reasons. The Analyst wallet balances endpoint values a watched mainnet wallet holding
by holding, and /search turns a spoken token name into a coin. All calls go through our own Cloudflare Worker, which
holds the key, allow-lists routes, validates parameters, caches and rate-limits; no key ships in the APK. Data is
attributed on every screen that shows it.

## 6. How does your app use Solana (Mobile Wallet Adapter or Seeker Connect)?

Earshot started from the official `expo-kit-minimal` template (`npx solana-mobile@latest create`) and uses Seeker
Connect over Mobile Wallet Adapter for everything it signs, on devnet: authorize and restore, Sign In With Solana
("Verify this wallet"), signTransactions ("Practice sign": the wallet signs a transfer that Earshot reads back but
does not send) and signAndSendTransactions (a real SOL transfer, after a spoken pre-sign summary of amount, dollar
value, recipient name and last four characters, fee, network and warnings). It reads balances, fees (getFeeForMessage),
recipient accounts and recent activity over Solana RPC, and resolves .skr names in both directions with Solana Mobile's
skr-domain library so recipients are heard by name. Connect-and-sign was verified with Fake Wallet before any feature
code (11/11 template end-to-end flows; log in docs/verification).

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

> Earshot: a Solana wallet companion built for TalkBack.
>
> Hear your balance. Hear the chart: prices become sound and vibration. Hear exactly what you're about to sign before
> your wallet opens.
>
> Built for blind and low-vision crypto users, on Seeker Connect + MWA, with @coingecko_api data at its core.
> @solanamobile @superteam
>
> TODO: video link
