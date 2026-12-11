import { useQuery } from '@tanstack/react-query'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { SOL } from '@/lib/assets'
import { getPrices } from '@/lib/coingecko'
import { getBalanceLamports } from '@/lib/solana'

/** Live SOL price from CoinGecko, refreshed every minute. */
export function useSolPrice() {
  return useQuery({
    queryKey: ['price', SOL.id],
    queryFn: async () => (await getPrices([SOL.id]))[SOL.id] ?? null,
    staleTime: 30_000,
    refetchInterval: 60_000,
  })
}

/** The connected account's SOL balance in lamports. */
export function useBalance() {
  const { account, client } = useSeekerWallet()
  const owner = account?.address
  return useQuery({
    queryKey: ['balance', owner],
    queryFn: () => getBalanceLamports(client, owner as string),
    enabled: Boolean(owner),
    refetchInterval: 30_000,
  })
}

/** Errors from the wallet SDK, as one sentence, or null when the user just closed the dialog. */
export function walletProblem(error: unknown): string | null {
  const code = (error as { code?: string })?.code
  switch (code) {
    case 'cancelled':
      return null
    case 'authorization-declined':
      return 'The wallet declined the connection.'
    case 'request-declined':
      return 'The wallet declined the request. Nothing was signed.'
    case 'no-wallet-found':
      return 'No Solana wallet app is installed on this phone. Install a wallet, such as Solana Mobile’s Fake Wallet for testing, and try again.'
    case 'association-failed':
      return 'The wallet app did not respond. Open your wallet app once, then try again.'
    case 'session-closed':
      return 'The wallet session closed before it finished. Check your recent transactions before trying again.'
    default:
      return 'The wallet reported a problem. Nothing was signed.'
  }
}
