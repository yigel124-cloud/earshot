// Getting devnet test SOL. Devnet's RPC faucet now answers "closed" (410) and points to
// faucet.solana.com, which needs a GitHub sign-in in a browser. Earshot tries the RPC
// faucet first, and when it is closed, copies the address and opens the web faucet.

import Clipboard from '@react-native-clipboard/clipboard'
import type { Client } from '@wallet-ui/react-native-kit'
import { Linking } from 'react-native'
import { AirdropError, FaucetClosedError, requestDevnetSol, waitForConfirmation, WEB_FAUCET_URL } from '@/lib/solana'

export type FaucetResult = 'arrived' | 'pending' | 'web' | 'failed'

export async function getTestSol(client: Client, owner: string, speak: (text: string) => void): Promise<FaucetResult> {
  try {
    speak('Asking the devnet faucet for 1 test SOL.')
    const signature = await requestDevnetSol(client, owner)
    const confirmed = (await waitForConfirmation(client, signature)) === 'confirmed'
    speak(
      confirmed
        ? 'Done. 1 test SOL arrived.'
        : 'The faucet sent it, but it is not confirmed yet. Check again in a minute.',
    )
    return confirmed ? 'arrived' : 'pending'
  } catch (error) {
    if (error instanceof FaucetClosedError) {
      Clipboard.setString(owner)
      speak(
        'The devnet faucet no longer gives SOL inside apps. Your address is copied. Opening faucet.solana.com: sign in with GitHub, paste the address, and choose devnet.',
      )
      await Linking.openURL(WEB_FAUCET_URL).catch(() => undefined)
      return 'web'
    }
    speak(error instanceof AirdropError ? error.message : 'The faucet did not answer. Try again later.')
    return 'failed'
  }
}
