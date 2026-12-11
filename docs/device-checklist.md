# Device checklist

What has to be confirmed on a real Android phone before the release build is submitted. The unit tests, the two
audits, the type check, lint and the Android JavaScript bundle already pass; none of those can hear a sound, feel a
vibration or run TalkBack. Tick each line on a phone (a Seeker if there is one) with Fake Wallet installed, and write
the result and the date next to it.

An emulator is enough for the lines marked (E). MuMu has no text-to-speech, speech recognition, TalkBack or camera.

## Wallet flow (what judges run first)

- [ ] (E) Fresh install → **Connect wallet** → approve in Fake Wallet → the home card shows the balance.
- [ ] (E) **Send** → contact or address → `0.01` → **Review** → **Practice sign** → wallet signs, nothing is sent.
- [ ] Fund the wallet (Receive → Get test SOL → faucet.solana.com), then **Confirm and sign** → "Sent to the network"
      → "Confirmed" receipt → **View on Solana Explorer** opens the transaction.
- [ ] (E) Decline in the wallet → Earshot says nothing was signed and returns to the check screen.
- [ ] (E) Press **Confirm and sign** while the summary is still being read → Earshot stops talking before the wallet
      opens.
- [ ] The receipt is heard once: "Confirmed" is not followed by a late "Waiting for confirmation".
- [ ] Turn the network off right after approving in the wallet → the receipt says the send is not confirmed yet and
      to check recent activity. It must never say that nothing was signed.
- [ ] After a confirmed send, stay on Home for a minute → no arrival signal. A send must never be followed by
      "received".
- [ ] (E) Kill and reopen the app → the wallet is still connected.

## Sound and touch

- [ ] **Settings → Signals guide**: each of the seven signals with a sound plays it, and its vibration matches the
      rhythm written on the row (short, medium, long). Up and Down, Done and Stop are easy to tell apart with eyes shut.
- [ ] Signal sounds set to **Vibration only**: no sound, vibration still there.
- [ ] **Hear a chart → Play chart**: about five seconds, pitch follows price, clicks and vibration on the big moves,
      then the spoken summary.
- [ ] Drag a finger across the candles and let it drift up and down on the way: the cursor follows to the far edge,
      each new point plays a note, and the page does not take the drag over as a scroll. A swipe that starts above or
      below the chart still scrolls the page.
- [ ] A sound playing does not cut off TalkBack's speech, and the other way round.

## TalkBack (screen off or eyes shut)

- [ ] Every screen: swipe through all controls; each says its name and role; nothing is read twice in a row.
- [ ] Home card reads wallet, balance, dollar value and today's SOL change in one stop.
- [ ] Chart: focus the chart, swipe up and down: it moves one point and reads it.
- [ ] Send → Review: the summary is spoken once, in order; a "Check" plays its signal first; **Hear it again** repeats.
- [ ] The whole send (open app → pick contact → amount → review → sign → receipt) with the screen off. Note the
      number of gestures and the time, for the README.
- [ ] Voice: **Ask → Ask by voice** → "How is SOL doing today?", "Send 0.1 SOL to Dana", "Show my address".

## Receive

- [ ] (E) The QR code scans with another phone's wallet or camera and gives exactly the connected address.
- [ ] Scan that code with a second copy of Earshot (Send → Scan code): the tick every second, the buzz, the address
      read back.
- [ ] Leave **Receive** open and send devnet SOL from the faucet: the arrival signal plays and Earshot says the
      amount and its dollar value within a few seconds. Then try it from another screen (it can take up to 30 s).
- [ ] **Share** opens the Android share sheet with the address (and the `.skr` name on a Seeker that has one).

## Checks that must stop a mistake

- [ ] Save a contact; try to send to another address with the same last four characters → **Cannot send**, with the
      look-alike explanation, and **Confirm and sign** disabled.
- [ ] Scan or paste a Solana Pay request with `spl-token=` → refused, nothing filled in.
- [ ] Paste a request with `label=` naming a saved contact but another address → the "not the address you saved" check.
- [ ] Send the same amount to the same address twice within two minutes → the repeat check on the second review.
- [ ] Amount in **US dollars**: `1` converts at the live price; the check screen shows "Price used" with a time. Wait
      on the check screen for more than a minute, then **Confirm and sign**: the wallet shows exactly the SOL amount
      that was read out, not a newer conversion.
- [ ] Paste a `solana:` link with `amount=` into the address field with the keyboard's own paste, leave the amount
      empty, **Review** → the amount from the link is used and read out.
- [ ] **Hear a chart → Check this token** on a token with little to report → the headline mark is the neutral bar,
      never a tick, and the last words are that it is not advice.

## Seeing it

- [ ] Text is set in Atkinson Hyperlegible: a zero has a slash through it, as in `0.01 SOL`. If the zero is plain, the
      build did not embed the fonts; run `npx expo prebuild -p android --clean` and build again.
- [ ] **Settings → Colours**: Dark, Maximum contrast and Light each redraw every screen; the choice survives closing
      the app.
- [ ] The chart: four corner brackets hold the point being read, and a dotted line runs from them to a bright mark on
      the scale at the right. Both follow the finger.
- [ ] **Home → Hear it** says the balance and today's SOL price without opening another screen.

- [ ] System font size at its largest: no text cut off, Send and Receive stack, the chart stays usable.
- [ ] Android **Colour correction** (deuteranomaly, protanomaly, tritanomaly) and **greyscale**: up and down, check and
      stop, hollow and solid candles are still told apart at a glance.
- [ ] Maximum contrast and Light palettes: same checks.

## Before release

- [ ] `.env` has the deployed `https` proxy URL; the release APK shows live prices on a phone that is not on the
      development machine's network.
- [ ] `LIVE_PROXY=1 npx vitest run test/live-proxy.test.ts` passes against the deployed proxy.
- [ ] No key in the APK: `unzip -p app-release.apk | strings | grep -i "CG-"` finds nothing.
- [ ] Two to four real screenshots and the video link are in the README.
