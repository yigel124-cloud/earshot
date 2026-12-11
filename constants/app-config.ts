import { DappIdentity } from '@solana-mobile/seeker-connect-react-native'
import { createSolanaDevnet, SolanaCluster } from '@wallet-ui/react-native-kit'

// The deployed proxy is baked in at build time from EXPO_PUBLIC_EARSHOT_PROXY_URL (see
// .env.example). Without it, or with it left empty, a debug build talks to `npm run dev` in
// proxy/ through `adb reverse tcp:8787 tcp:8787`.
const proxyUrl = (process.env.EXPO_PUBLIC_EARSHOT_PROXY_URL || 'http://127.0.0.1:8787').replace(/\/+$/, '')

export class AppConfig {
  /** Sends and balances use devnet: test SOL with no real value. */
  static cluster: SolanaCluster = createSolanaDevnet({ url: 'https://api.devnet.solana.com' })
  static clusterName = 'devnet'
  /** .skr names live on mainnet whatever cluster the app uses; reads only. */
  static mainnetRpcUrl = 'https://api.mainnet-beta.solana.com'
  static explorerTx = (signature: string) => `https://explorer.solana.com/tx/${signature}?cluster=devnet`
  static identity: DappIdentity = { name: 'Earshot', uri: 'https://github.com/yigel124-cloud/earshot' }
  static proxyUrl = proxyUrl
}
