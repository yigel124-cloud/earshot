import Clipboard from '@react-native-clipboard/clipboard'
import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import {
  Attribution,
  BigButton,
  Body,
  Card,
  Delta,
  Field,
  Half,
  Heading,
  Notice,
  Row,
  Said,
  Screen,
  useTheme,
} from '@/components/ui'
import { AppConfig } from '@/constants/app-config'
import { type as sizes } from '@/constants/theme'
import { isSolanaAddress, shortAddress, spokenAddressEnd } from '@/lib/address'
import { describeActivity, type ActivityLine } from '@/lib/answer'
import { DataError, getWalletBalances } from '@/lib/coingecko'
import { formatAmount, formatUsd, plural, spokenChange, spokenUsd } from '@/lib/format'
import { useBalance, useSolPrice } from '@/lib/hooks'
import { LAMPORTS_PER_SOL } from '@/lib/presign'
import { asSkrName, resolveSkr } from '@/lib/skr'
import { getRecentActivity } from '@/lib/solana'
import { say } from '@/lib/speech'
import { useStore } from '@/lib/store'

export default function PortfolioScreen() {
  const theme = useTheme()
  const router = useRouter()
  const { account, client } = useSeekerWallet()
  const { settings, updateSettings, contacts } = useStore()
  const balance = useBalance()
  const price = useSolPrice()
  const [said, setSaid] = useState('')
  const [activity, setActivity] = useState<ActivityLine[] | null>(null)
  const [loadingActivity, setLoadingActivity] = useState(false)
  const [watchText, setWatchText] = useState('')
  const [editingWatch, setEditingWatch] = useState(false)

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
  const solChange = price.data?.change24h ?? null

  function readAll() {
    const parts: string[] = []
    if (account && sol !== null) {
      parts.push(
        `Devnet wallet: ${formatAmount(sol)} SOL${solUsd !== null ? `, about ${spokenUsd(solUsd)} at today's price` : ''}.`,
      )
    }
    if (watch.data) {
      parts.push(
        `Watched mainnet wallet: about ${spokenUsd(watch.data.totalUsd)} in ${plural(watch.data.tokenCount, 'token')}.`,
      )
      for (const holding of watch.data.holdings.slice(0, 5)) {
        parts.push(
          `${holding.symbol}: ${formatAmount(holding.amount, 4)}, ${holding.valueUsd !== null ? spokenUsd(holding.valueUsd) : 'no price'}${holding.change24h !== null ? `, price ${spokenChange(holding.change24h)} today` : ''}.`,
        )
      }
    }
    speak(
      parts.length
        ? parts.join(' ')
        : 'Nothing to read yet. Connect a wallet, or add a mainnet address to watch below.',
    )
  }

  async function readActivity() {
    if (!account) return
    setLoadingActivity(true)
    try {
      const recent = await getRecentActivity(client, account.address, 5)
      const lines = describeActivity(recent, (address) => contacts.find((c) => c.address === address)?.name)
      setActivity(lines)
      setSaid('')
      void say(
        lines.length
          ? `Your last ${plural(lines.length, 'transaction')}, newest first. ${lines.map((line) => line.text).join(' ')}`
          : `This ${AppConfig.clusterName} wallet has no transactions yet.`,
      )
    } catch {
      speak('Could not load your recent activity. Try again in a moment.')
    } finally {
      setLoadingActivity(false)
    }
  }

  async function saveWatch(input: string) {
    const text = input.trim()
    let target: string | null = isSolanaAddress(text) ? text : null
    const skr = target ? null : asSkrName(text)
    if (!target && skr) target = await resolveSkr(skr).catch(() => null)
    if (!target) {
      speak('That is not a Solana address or a registered .skr name.')
      return
    }
    updateSettings({ watchAddress: target })
    setEditingWatch(false)
    setWatchText('')
    speak(`Watching the mainnet wallet ${spokenAddressEnd(target)}. Earshot only reads it.`)
  }

  const showWatchForm = !settings.watchAddress || editingWatch

  return (
    <Screen title="Balances and activity" footer={<Attribution onchain={Boolean(settings.watchAddress)} />}>
      <BigButton label="Read it all to me" variant="primary" onPress={readAll} testID="read-portfolio" />
      <Said text={said} onRepeat={() => void say(said)} />

      <Heading>Devnet wallet</Heading>
      {account ? (
        <>
          <Card
            label={`SOL: ${sol !== null ? `${formatAmount(sol)} SOL` : 'loading'}${solUsd !== null ? `, worth ${formatUsd(solUsd)}` : ''}${solChange !== null ? `, SOL price ${spokenChange(solChange)} today` : ''}`}
          >
            <Text style={[styles.symbol, { color: theme.text }]}>SOL</Text>
            <Text style={[styles.amount, { color: theme.text }]}>
              {sol !== null ? `${formatAmount(sol)} SOL` : 'Loading…'}
              {solUsd !== null ? ` · ${formatUsd(solUsd)}` : ''}
            </Text>
            {price.data ? (
              <View style={styles.priceRow}>
                <Text style={[styles.caption, { color: theme.muted }]}>Price {formatUsd(price.data.usd)}</Text>
                <Delta pct={solChange} suffix=" today" />
              </View>
            ) : null}
          </Card>
          <Body muted>Devnet SOL is test money. Its value uses the live SOL price from CoinGecko.</Body>
          <BigButton
            label="Recent activity"
            detail="Your last 5 transactions, read out and listed"
            busy={loadingActivity}
            onPress={() => void readActivity()}
            testID="read-activity"
          />
          {activity?.map((line) => (
            <Notice key={line.signature} signal={line.signal} title={line.title} text={line.detail} label={line.text} />
          ))}
          {activity && !activity.length ? <Body muted>No transactions yet.</Body> : null}
        </>
      ) : (
        <Body>No wallet connected.</Body>
      )}

      <Heading>Watched mainnet wallet</Heading>
      {settings.watchAddress && !editingWatch ? (
        <>
          {watch.isLoading ? <Body>Loading holdings from CoinGecko…</Body> : null}
          {watch.error ? (
            <Body>{watch.error instanceof DataError ? watch.error.message : 'Could not load the holdings.'}</Body>
          ) : null}
          {watch.data ? (
            <>
              <Card
                label={`Wallet ${spokenAddressEnd(settings.watchAddress)}: about ${formatUsd(watch.data.totalUsd)} in ${plural(watch.data.tokenCount, 'token')}`}
              >
                <Text style={[styles.caption, { color: theme.muted }]}>
                  Wallet {shortAddress(settings.watchAddress)} · mainnet, read only
                </Text>
                <Text style={[styles.total, { color: theme.text }]}>{formatUsd(watch.data.totalUsd)}</Text>
                <Text style={[styles.caption, { color: theme.muted }]}>{plural(watch.data.tokenCount, 'token')}</Text>
              </Card>
              {watch.data.holdings.slice(0, 20).map((holding) => (
                <Card
                  key={`${holding.mint}-${holding.symbol}`}
                  label={`${holding.symbol}, ${holding.name}: ${formatAmount(holding.amount, 4)}${holding.valueUsd !== null ? `, worth ${formatUsd(holding.valueUsd)}` : ', no price'}${holding.change24h !== null ? `, price ${spokenChange(holding.change24h)} today` : ''}`}
                >
                  <Text style={[styles.amount, { color: theme.text }]}>
                    {holding.symbol} · {holding.valueUsd !== null ? formatUsd(holding.valueUsd) : 'no price'}
                  </Text>
                  <View style={styles.priceRow}>
                    <Text style={[styles.caption, { color: theme.muted }]}>
                      {formatAmount(holding.amount, 4)} {holding.symbol}
                    </Text>
                    <Delta pct={holding.change24h} suffix=" today" />
                  </View>
                </Card>
              ))}
            </>
          ) : null}
          <BigButton label="Watch a different wallet" onPress={() => setEditingWatch(true)} />
        </>
      ) : null}
      {showWatchForm ? (
        <>
          <Body muted>
            Optional. Earshot reads what a mainnet address holds, with every token priced by CoinGecko. It never signs
            for it.
          </Body>
          {account ? (
            <BigButton
              label="Watch my own wallet"
              detail="The address of the wallet you connected, on mainnet"
              onPress={() => void saveWatch(account.address)}
              testID="watch-own"
            />
          ) : null}
          <Field
            label="Mainnet address or .skr name"
            value={watchText}
            onChangeText={setWatchText}
            autoCapitalize="none"
            autoCorrect={false}
            testID="watch-input"
          />
          <Row>
            <Half>
              <BigButton
                label="Paste"
                onPress={async () => {
                  const text = (await Clipboard.getString()).trim()
                  if (text) setWatchText(text)
                  void say(text ? 'Pasted.' : 'The clipboard is empty.')
                }}
              />
            </Half>
            <Half>
              <BigButton label="Watch it" onPress={() => void saveWatch(watchText)} disabled={!watchText.trim()} />
            </Half>
          </Row>
          {settings.watchAddress ? (
            <BigButton
              label="Stop watching"
              variant="danger"
              onPress={() => {
                updateSettings({ watchAddress: null })
                setEditingWatch(false)
                speak('Watched address removed.')
              }}
            />
          ) : null}
        </>
      ) : null}

      {account ? (
        <BigButton label="Receive" detail="Your address, and test SOL" onPress={() => router.push('/receive')} />
      ) : null}
    </Screen>
  )
}

const styles = StyleSheet.create({
  symbol: { fontSize: 22, fontWeight: '800' },
  amount: { fontSize: sizes.body, fontWeight: '800' },
  total: { fontSize: 32, fontWeight: '800' },
  caption: { fontSize: sizes.small, fontWeight: '600' },
  priceRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, rowGap: 4 },
})
