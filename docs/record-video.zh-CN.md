# 录演示视频（给负责录屏的人）

目标：一段不超过 3:00 的手机录屏，Earshot 自己说话就是旁白，不需要另外配音。英文的完整分镜在
[`demo-script.md`](demo-script.md)，这里是能一次录完的简化版。

赛道的硬要求：

- 最长 3 分钟，任何人凭链接能看。超过就剪，宁短勿长。
- 必须拍到钱包流程：连接钱包，以及签名。
- 在 Seeker、安卓手机，或装了 Fake Wallet 的模拟器上录。MuMu 没有语音引擎，Earshot 在上面不会说话，所以说话
  的镜头要用真机。

## 录之前（约 10 分钟）

1. 装两个 APK：
   - Fake Wallet：<https://github.com/solana-mobile/mobile-wallet-adapter/releases> 里的 `fakewallet-v1-debug.apk`
   - Earshot：<https://github.com/yigel124-cloud/earshot/releases/download/v1.0.0/earshot-v1.0.0.apk>
2. 打开 Earshot，**Connect wallet**，在 Fake Wallet 里批准。
3. 领测试币：**Receive → Get test SOL**。它会复制地址并打开 faucet.solana.com，用 GitHub 登录，选 devnet，领 1 到 2
   个 SOL。回到 Earshot 等它播报 "Received"。这一段可以顺手录下来，第 5 个镜头用得上。
4. 存一个联系人：**Send → Contacts**，Name 填 `Dana`，Address 填下面第一行，点 **Save contact**。
5. 把下面第二行复制到备忘录里备用。它和 Dana 的地址末四位一样，是用来演示"仿冒地址"的：

   ```
   8tGaEo4DvWhmtWzDEgbWX673tgR6M3hW7xa2qHxG5R2z
   3Kq9hYb2ZtWnVx7UuJm4sPd6cRf8eLg1AoBiTyH15R2z
   ```

6. **Settings → Disconnect**，让视频从"未连接"开始。
7. 手机开勿扰，音量开大，竖屏。系统录屏的声音来源选"设备声音"（媒体声音）。

## 镜头（合计不超过 3:00）

| 时间      | 做什么                                                                                                                               | 要拍到                                         |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------- |
| 0:00–0:20 | 打开 Earshot → **Connect wallet** → 在 Fake Wallet 里批准 → 回到首页点 **Hear it**                                                   | 连接成功的提示音，它念出余额                   |
| 0:20–0:50 | **Hear a chart → Play chart**，听完约 5 秒；再用手指横着划过 K 线                                                                    | 音高随价格走，角标跟着手指，每到一点响一声     |
| 0:50–1:35 | 返回 → **Send** → 点联系人 **Dana** → Amount in 选 **US dollars**，填 `1` → **Review**，让它念完 → **Confirm and sign** → 钱包里批准 | 签名前的朗读，然后 Sent，再到 Confirmed 的回执 |
| 1:35–1:55 | 再进 **Send**，把备忘录里那行仿冒地址粘进地址栏，金额 `0.01` → **Review**                                                            | "Cannot send"，确认键是灰的                    |
| 1:55–2:15 | 首页 → **Receive**，停在二维码上，点 **Hear my address**                                                                             | 二维码和分组的地址；有到账播报的素材就接在这里 |
| 2:15–2:45 | **Settings → Signals guide**，点 **Up** 和 **Stop**；往下滑，Colour vision 依次选 **Deutan**、**No colour**                          | 每个信号的声音；颜色变了，形状和文字不变       |
| 2:45–3:00 | 回到首页停两秒                                                                                                                       | 收尾                                           |

两个录屏录不到的东西：

- **震动**。想让人感觉到，就把手机放在桌面上，用另一台手机对着拍 Signals guide 那一段，嗡嗡声能录进去。
- **TalkBack 的声音**。系统录屏通常录不进读屏的语音。想加一个 TalkBack 镜头，同样用另一台手机对着拍：打开
  TalkBack，在首页滑到钱包那一块，听它读出余额。

## 不能出现在画面里

- 任何 key 或 token，Cloudflare 和 GitHub 的后台页面。
- 主网交易，买卖，盈亏。
- "第一个""唯一"这类说法。
- 通知栏里的私人消息。

## 录完之后

- 把原始录屏发回来，附上手机型号和安卓版本，以及哪一步不对劲。
- 成片传到 YouTube（不公开列出）、Loom 或 X，确认不登录也能打开，再把链接填进 README 和
  [`submission.md`](submission.md)。
