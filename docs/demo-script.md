# Demo video: shot list (3:00 at most)

A shorter version that can be recorded in one take, in Chinese, for the person holding the phone:
[`record-video.zh-CN.md`](record-video.zh-CN.md).

The rule from the listing: up to three minutes, viewable by anyone with the link, showing the wallet flow on a Seeker,
an Android device or an emulator with Fake Wallet. Record on a real phone if at all possible: an emulator has no
vibration and often no speech. Turn the volume up, and put the phone on a table for the vibration shots so the buzz
is audible. Add captions for everything Earshot says.

| Time      | On screen                                                                                                                                  | Said (voice-over or captions)                                                                                                                                      |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0:00–0:15 | A red and green candle chart of your own, then the same in greyscale; then a confirm screen with the display off.                          | Crypto shows rising and falling as green and red, and asks you to approve payments on a screen. Not everyone sees colour. Not everyone sees the screen.            |
| 0:15–0:30 | Earshot home. Tap Hear it: it says the balance and SOL's change. Then TalkBack on, swipe to the wallet card.                               | Earshot is a Solana wallet companion you can use by ear, by touch and without colour. Prices and values come from the CoinGecko API.                               |
| 0:30–0:50 | Connect wallet → Fake Wallet (or Seed Vault) approves → "Connected" signal.                                                                | It connects to the wallet on the phone with Seeker Connect. Earshot never holds a key.                                                                             |
| 0:50–1:20 | Hear a chart → Play chart. Then drag a finger across the candles: the brackets follow and each point plays. Switch the phone to greyscale. | CoinGecko candles become five seconds of sound. On screen a hollow candle rose and a solid one fell, so the chart reads the same without colour.                   |
| 1:20–2:05 | Send → contact → amount in dollars → Review. Let the read-back play. Then the look-alike address.                                          | Before the wallet opens, Earshot reads back what you are signing. An address made to end like a contact's would sound right, so Earshot stops it.                  |
| 2:05–2:25 | Confirm and sign → wallet → "Sent" → "Confirmed" receipt, with the screen off for part of it.                                              | Sent, then confirmed: each with its own sound and vibration. You never have to guess whether it went through.                                                      |
| 2:25–2:45 | Receive → QR code → send devnet SOL from the faucet → the arrival signal and the spoken amount.                                            | Receiving: Earshot says the moment money arrives, and what it is worth.                                                                                            |
| 2:45–3:00 | Signals guide: tap two signals, flip the colour vision preview to "No colour". End on the logo.                                            | Every signal is a shape, a word, a sound and a vibration. Checked by tests on every screen and under four simulated kinds of colour blindness. Earshot, on Seeker. |

Do not show: a key or the proxy's `.dev.vars`, any mainnet transaction, any buy or sell, any profit or loss.
Do not say: "first", "only", or anything that has not been measured.
