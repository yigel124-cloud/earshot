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
  Caption,
  Delta,
  Field,
  Half,
  Heading,
  List,
  ListItem,
  Mono,
  NavRow,
  Notice,
  Row,
  Said,
  Screen,
  Spread,
  useTheme,
} from '@/components/ui'
import { AppConfig } from '@/constants/app-config'
import { font, type as sizes } from '@/constants/theme'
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
          <List>
            <ListItem
              label={`SOL: ${sol !== null ? `${formatAmount(sol)} SOL` : 'loading'}${solUsd !== null ? `, worth ${formatUsd(solUsd)}` : ''}${solChange !== null ? `, SOL price ${spokenChange(solChange)} today` : ''}`}
            >
              <Spread>
                <Text style={[styles.symbol, { color: theme.text }]}>SOL</Text>
                <Text style={[styles.value, { color: theme.text }]}>
                  {solUsd !== null ? formatUsd(solUsd) : sol !== null ? `${formatAmount(sol)} SOL` : 'Loading…'}
                </Text>
              </Spread>
              <Spread>
                <Caption>
                  {sol !== null && solUsd !== null ? `${formatAmount(sol)} SOL` : ''}
                  {price.data
                    ? `${sol !== null && solUsd !== null ? ' at ' : 'Price '}${formatUsd(price.data.usd)}`
                    : ''}
                </Caption>
                {price.data ? <Delta pct={solChange} suffix=" today" /> : null}
              </Spread>
            </ListItem>
          </List>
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
              <View
                accessible
                accessibilityLabel={`Wallet ${spokenAddressEnd(settings.watchAddress)}: about ${formatUsd(watch.data.totalUsd)} in ${plural(watch.data.tokenCount, 'token')}`}
              >
                <Caption>Mainnet, read only</Caption>
                <Mono style={styles.watched}>{shortAddress(settings.watchAddress)}</Mono>
                <Text style={[styles.total, { color: theme.text }]}>{formatUsd(watch.data.totalUsd)}</Text>
                <Caption>in {plural(watch.data.tokenCount, 'token')}</Caption>
              </View>
              {watch.data.holdings.length ? (
                <List>
                  {watch.data.holdings.slice(0, 20).map((holding) => (
                    <ListItem
                      key={`${holding.mint}-${holding.symbol}`}
                      label={`${holding.symbol}, ${holding.name}: ${formatAmount(holding.amount, 4)}${holding.valueUsd !== null ? `, worth ${formatUsd(holding.valueUsd)}` : ', no price'}${holding.change24h !== null ? `, price ${spokenChange(holding.change24h)} today` : ''}`}
                    >
                      <Spread>
                        <Text style={[styles.symbol, { color: theme.text }]}>{holding.symbol}</Text>
                        <Text style={[styles.value, { color: theme.text }]}>
                          {holding.valueUsd !== null ? formatUsd(holding.valueUsd) : 'No price'}
                        </Text>
                      </Spread>
                      <Spread>
                        <Caption>
                          {formatAmount(holding.amount, 4)} {holding.symbol}
                        </Caption>
                        <Delta pct={holding.change24h} suffix=" today" />
                      </Spread>
                    </ListItem>
                  ))}
                </List>
              ) : null}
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
        <List>
          <NavRow label="Receive" detail="Your address, and test SOL" onPress={() => router.push('/receive')} />
        </List>
      ) : null}
    </Screen>
  )
}

const styles = StyleSheet.create({
  symbol: { fontFamily: font.semibold, fontSize: sizes.button, lineHeight: sizes.button * 1.3 },
  value: {
    fontFamily: font.medium,
    fontSize: sizes.button,
    lineHeight: sizes.button * 1.3,
    fontVariant: ['tabular-nums'],
  },
  watched: { fontSize: sizes.small, lineHeight: sizes.small * 1.4 },
  total: {
    fontFamily: font.light,
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
    marginTop: 6,
  },
})
