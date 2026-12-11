import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Text } from 'react-native'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Attribution, BigButton, Body, Card, Heading, Said, Screen, useTheme } from '@/components/ui'
import { AppConfig } from '@/constants/app-config'
import { DataError, getWalletBalances } from '@/lib/coingecko'
import { formatAmount, formatPercent, formatUsd, plural, spokenChange, spokenUsd } from '@/lib/format'
import { useBalance, useSolPrice } from '@/lib/hooks'
import { LAMPORTS_PER_SOL } from '@/lib/presign'
import { getTestSol } from '@/lib/faucet'
import { say } from '@/lib/speech'
import { useStore } from '@/lib/store'

export default function PortfolioScreen() {
  const theme = useTheme()
  const router = useRouter()
  const queryClient = useQueryClient()
  const { account, client } = useSeekerWallet()
  const { settings } = useStore()
  const balance = useBalance()
  const price = useSolPrice()
  const [said, setSaid] = useState('')
  const [funding, setFunding] = useState(false)

  const watch = useQuery({
    queryKey: ['watch', settings.watchAddress],
    queryFn: () => getWalletBalances(settings.watchAddress as string),
    enabled: Boolean(settings.watchAddress),
    staleTime: 60_000,
  })

  const speak = (text: string) => {
    setSaid(text)
    void say(text)
  }

  const sol = balance.data !== undefined ? balance.data / LAMPORTS_PER_SOL : null
  const solPrice = price.data?.usd ?? null
  const solUsd = sol !== null && solPrice !== null ? sol * solPrice : null

  function readAll() {
    const parts: string[] = []
    if (account && sol !== null) {
      parts.push(
        `Devnet wallet: ${formatAmount(sol)} SOL${solUsd !== null ? `, about ${spokenUsd(solUsd)} at today's price` : ''}.`,
      )
    }
    if (watch.data) {
      parts.push(
        `Watched mainnet wallet: about ${spokenUsd(watch.data.totalUsd)} in ${plural(watch.data.holdings.length, 'token')}.`,
      )
      for (const holding of watch.data.holdings.slice(0, 5)) {
        parts.push(
          `${holding.symbol}: ${formatAmount(holding.amount, 4)}, ${holding.valueUsd !== null ? spokenUsd(holding.valueUsd) : 'no price'}${holding.change24h !== null ? `, ${spokenChange(holding.change24h)} today` : ''}.`,
        )
      }
    }
    speak(
      parts.length ? parts.join(' ') : 'Nothing to read yet. Connect a wallet or add a watched address in Settings.',
    )
  }

  async function fund() {
    if (!account) return
    setFunding(true)
    try {
      await getTestSol(client, account.address, speak)
      await queryClient.invalidateQueries({ queryKey: ['balance'] })
    } finally {
      setFunding(false)
    }
  }

  return (
    <Screen title="Portfolio" footer={<Attribution onchain={Boolean(settings.watchAddress)} />}>
      <BigButton label="Read it all to me" variant="primary" onPress={readAll} testID="read-portfolio" />
      <Said text={said} onRepeat={() => void say(said)} />

      <Heading>Devnet wallet</Heading>
      {account ? (
        <>
          <Card
            label={`SOL: ${sol !== null ? `${formatAmount(sol)} SOL` : 'loading'}${solUsd !== null ? `, worth ${formatUsd(solUsd)}` : ''}${price.data?.change24h != null ? `, SOL price ${spokenChange(price.data.change24h)} today` : ''}`}
          >
            <Text style={{ color: theme.text, fontSize: 22, fontWeight: '800' }}>SOL</Text>
            <Text style={{ color: theme.text, fontSize: 20 }}>
              {sol !== null ? `${formatAmount(sol)} SOL` : 'Loading…'}
              {solUsd !== null ? ` · ${formatUsd(solUsd)}` : ''}
            </Text>
            {price.data ? (
              <Text style={{ color: theme.muted, fontSize: 17 }}>
                Price {formatUsd(price.data.usd)}
                {price.data.change24h !== null ? ` · ${formatPercent(price.data.change24h)} today` : ''}
              </Text>
            ) : null}
          </Card>
          <Body muted>Devnet SOL is test money. Its value uses the live SOL price from CoinGecko.</Body>
          <BigButton
            label="Get test SOL"
            detail={`From the ${AppConfig.clusterName} faucet`}
            hint="If the faucet only works on the web, Earshot copies your address and opens it"
            busy={funding}
            onPress={() => void fund()}
            testID="airdrop"
          />
        </>
      ) : (
        <Body>No wallet connected.</Body>
      )}

      <Heading>Watched mainnet wallet</Heading>
      {settings.watchAddress ? (
        <>
          {watch.isLoading ? <Body>Loading holdings from CoinGecko…</Body> : null}
          {watch.error ? (
            <Body>{watch.error instanceof DataError ? watch.error.message : 'Could not load the holdings.'}</Body>
          ) : null}
          {watch.data ? (
            <>
              <Card
                label={`Total about ${formatUsd(watch.data.totalUsd)} in ${plural(watch.data.holdings.length, 'token')}`}
              >
                <Text style={{ color: theme.text, fontSize: 28, fontWeight: '800' }}>
                  {formatUsd(watch.data.totalUsd)}
                </Text>
                <Text style={{ color: theme.muted, fontSize: 17 }}>{plural(watch.data.holdings.length, 'token')}</Text>
              </Card>
              {watch.data.holdings.slice(0, 20).map((holding) => (
                <Card
                  key={`${holding.mint}-${holding.symbol}`}
                  label={`${holding.symbol}, ${holding.name}: ${formatAmount(holding.amount, 4)}${holding.valueUsd !== null ? `, worth ${formatUsd(holding.valueUsd)}` : ', no price'}${holding.change24h !== null ? `, ${spokenChange(holding.change24h)} today` : ''}`}
                >
                  <Text style={{ color: theme.text, fontSize: 20, fontWeight: '800' }}>
                    {holding.symbol} · {holding.valueUsd !== null ? formatUsd(holding.valueUsd) : 'no price'}
                  </Text>
                  <Text style={{ color: theme.muted, fontSize: 17 }}>
                    {formatAmount(holding.amount, 4)} {holding.symbol}
                    {holding.change24h !== null ? ` · ${formatPercent(holding.change24h)} today` : ''}
                  </Text>
                </Card>
              ))}
            </>
          ) : null}
        </>
      ) : (
        <>
          <Body>
            Add a mainnet address in Settings to hear what it holds. Earshot only reads it; it never signs for it.
          </Body>
          <BigButton label="Add a watched address" onPress={() => router.push('/settings')} />
        </>
      )}
    </Screen>
  )
}
