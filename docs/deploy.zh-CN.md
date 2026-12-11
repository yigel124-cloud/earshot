# 把 Earshot 上线（中文步骤）

评委要能用上 App，需要两样东西：一个 CoinGecko 中转服务（代理），和一个连着这个代理的 APK。两样都由 GitHub
从这个仓库自动构建，不用在自己电脑上装 Node、Wrangler 或安卓工具链。下面每一步都能在手机浏览器里完成。

英文版见 [`deploy.md`](deploy.md)。

**最重要的一条：CoinGecko key 只放进 Cloudflare 的 Secret，别的地方都不放。** 不进仓库，不进 GitHub 设置，不发
聊天，不出现在截图和视频里。key 泄露会被取消参赛资格。

## 先准备

- 一把 CoinGecko API key：用比赛的申请表领（申请表 2026 年 12 月 12 日 23:59 UTC 截止，也就是洛杉矶时间当天
  15:59）。
- 一个免费的 Cloudflare 账号。

## 1. 让 GitHub 能部署到你的 Cloudflare

1. 在 [dash.cloudflare.com](https://dash.cloudflare.com) 注册，进一次 **Workers & Pages** 页面，系统会给你分配
   一个 `workers.dev` 地址。这个页面上有 **Account ID**，复制下来。
2. 在 Cloudflare 打开 **My Profile → API Tokens**（或 **Manage Account → Account API Tokens**），点 **Create
   Token**，选模板 **Edit Cloudflare Workers**，保持默认，创建。把 token 复制下来，它只显示一次。
3. 回到 GitHub 的这个仓库：**Settings → Secrets and variables → Actions → New repository secret**，加两条：
   - `CLOUDFLARE_API_TOKEN`：第 2 步的 token
   - `CLOUDFLARE_ACCOUNT_ID`：第 1 步的 Account ID

## 2. 部署代理

1. 打开 **Actions → CoinGecko proxy → Run workflow**。
2. 跑完后点进这次运行，Summary 里会显示代理地址，形如 `https://earshot-proxy.<你的名字>.workers.dev`。在浏览器
   打开 `<地址>/health`，看到 `"ok": true` 就对了。

## 3. 把 CoinGecko key 交给代理

在 Cloudflare：**Workers & Pages → earshot-proxy → Settings → Variables and Secrets → Add**。类型选
**Secret**，名字填 `COINGECKO_API_KEY`，值粘贴 key，然后 Deploy。以后重新部署不会丢。

这时 `<地址>/health` 会显示 `"upstream": "coingecko-pro"`。没有 key 时代理也能用 CoinGecko 的公开接口回答，
但限流很紧，"关注主网钱包"会返回 `needs_key`。

## 4. 打 APK

1. 仓库里：**Settings → Secrets and variables → Actions → Variables → New repository variable**，加
   `EARSHOT_PROXY_URL`，值是第 2 步的代理地址。它是 Variable 不是 Secret：这个地址会打进 APK，本来就是公开的。
2. 打开 **Actions → Android APK → Run workflow**。要发布就在输入框里填版本名，比如 `v1.0.0`；留空就只构建。
3. 构建大约 20 到 30 分钟。填了版本名的话，APK 会出现在仓库的 **Releases** 里；没填就在这次运行页面底部的
   **Artifacts** 里下载。

另外，每次往 `main` 推送改动 App 的代码，也会自动构建一个 APK。如果 APK 里发现像 CoinGecko key 的内容，构建会
直接失败，不会发布。

## 之后

- 把 Release 链接、代理地址和真机截图填进 README，补齐 `docs/submission.md`。
- 用发布的 APK 在真机上把 [`device-checklist.md`](device-checklist.md) 走一遍。
