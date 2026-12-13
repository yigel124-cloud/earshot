# Earshot — Long Tail submission materials (Seeker Mobile Apps)

Listing: https://superteam.fun/earn/listing/long-tail-seeker-mobile-apps-with-coingecko-data/
Deadline: 2026-12-15 23:59 UTC (2026-12-16 07:59 Beijing time).

## "Link to your submission"

https://github.com/yigel124-cloud/earshot/releases/tag/v1.0.0

## 1. Public GitHub repository

https://github.com/yigel124-cloud/earshot

## 2. Link to your installable APK

https://github.com/yigel124-cloud/earshot/releases/download/v1.0.0/earshot-v1.0.0.apk

## 3. Demo video (2:52)

https://youtube.com/shorts/2gxCMiI_aCM

Practice sign requests a wallet signature but does not broadcast a transaction or move funds. It must not be described as a confirmed transfer.

## 4. Project name and one-line pitch

Earshot: an Android Solana wallet companion that turns balances, charts and transaction reviews into speech, sound and touch, with visuals that do not rely on colour.

## 5. What role does CoinGecko API play in your project?

CoinGecko supplies Earshot's market prices, chart candles, token data and watched-wallet valuations. /simple/price adds USD estimates and price timestamps to SOL balances and send reviews, supports dollar-denominated input, and values incoming payments. Coin OHLC and Solana token OHLCV drive audio charts, haptic markers, spoken summaries and hollow/solid candles. Onchain token endpoints provide mint/freeze authority, honeypot, holder concentration, creator holdings, liquidity and GT score; Earshot explains available signals and missing data without declaring a token safe. The wallet balances endpoint provides a read-only mainnet portfolio view, while search and coin metadata resolve token names. Requests go through a Cloudflare Worker with route validation, caching and rate limits; the API key stays off the device. Solana balances, fees and transaction status come from RPC.

## 6. How does your app use Solana Mobile?

Built from Solana Mobile's official expo-kit-minimal template, Earshot uses Seeker Connect over Mobile Wallet Adapter to connect and restore wallet authorization, sign transactions, and send SOL on devnet. Before approval, a spoken review covers the amount, USD estimate, recipient, network fee, remaining balance and warnings, including look-alike addresses. Practice sign uses signTransactions without broadcasting and is available with zero devnet SOL; actual sends use signAndSendTransactions and require sufficient funds. Solana RPC supplies balances, fee estimates, recipient checks, recent activity and confirmation status, and balance monitoring triggers incoming-payment announcements. The app resolves .skr names in both directions through @solana-mobile/skr-domain and displays a receive QR code. Mainnet wallet views are read-only; transfers remain on devnet.

## 7. Team members' X handles

@Ggagagqmdk, @Stella49377834, @XDavid796994, @yin_yiping

## 8. Feedback on building with CoinGecko API (optional)

Consistent numeric types and chronological ordering across OHLC and OHLCV responses would simplify parsing for audio charts and spoken token summaries.

## X post

The submitter reported publishing the project post on X on 2026-12-13. Publisher: @Ggagagqmdk.

Prepared post text:

Meet Earshot: a Solana wallet companion built around speech, sound and touch. Hear your balance, explore audio charts and review devnet sends aloud.

Built with @coingecko_api + @solanamobile for @superteam Long Tail.

https://youtube.com/shorts/2gxCMiI_aCM
