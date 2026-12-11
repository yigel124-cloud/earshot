import { useQuery } from '@tanstack/react-query'
import { useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { PriceChart } from '@/components/price-chart'
import {
  Attribution,
  BigButton,
  Body,
  Card,
  Choice,
  Delta,
  Field,
  Half,
  Heading,
  Mark,
  Row,
  Said,
  Screen,
  useTheme,
} from '@/components/ui'
import { type as sizes } from '@/constants/theme'
import { isSolanaAddress } from '@/lib/address'
import { chartAnswer } from '@/lib/answer'
import { ASSETS, assetById, assetByMint } from '@/lib/assets'
import { playWav, stopSound } from '@/lib/audio'
import { describeCandle } from '@/lib/chart'
import {
  DataError,
  getCoinCandles,
  getSolanaMint,
  getToken,
  getTokenCandles,
  getTokenInfo,
  searchCoins,
} from '@/lib/coingecko'
import { formatUsd, spokenChange } from '@/lib/format'
import { assessSafety, safetyFacts, type SafetyReport } from '@/lib/safety'
import type { SignalId } from '@/lib/signals'
import { sonify, tone, vibrationPattern } from '@/lib/sonify'
import { say, stopSpeaking } from '@/lib/speech'

const QUICK = ['solana', 'seeker', 'jupiter-exchange-solana', 'bonk', 'dogwifcoin', 'jito-governance-token']

interface Target {
  /** CoinGecko coin id; null for a token CoinGecko only knows onchain, charted from its pools. */
  id: string | null
  symbol: string
  mint?: string
}

// A check that finds little gets the neutral mark, never the tick: Earshot reports what the
// public data shows and does not approve a token.
const LEVEL_SIGNAL: Record<SafetyReport['level'], SignalId> = {
  'serious warning signs': 'critical',
  'some warning signs': 'caution',
  'few warning signs': 'flat',
  'not enough data': 'unknown',
}

export default function ChartScreen() {
  const theme = useTheme()
  const params = useLocalSearchParams<{ id?: string; symbol?: string; mint?: string; days?: string; play?: string }>()
  const [target, setTarget] = useState<Target>(() => {
    const known = params.id ? assetById(params.id) : undefined
    return params.id
      ? { id: params.id, symbol: params.symbol || known?.symbol || params.id, mint: params.mint || known?.mint }
      : { id: 'solana', symbol: 'SOL', mint: assetById('solana')?.mint }
  })
  const [days, setDays] = useState<1 | 7>(params.days === '7' ? 7 : 1)
  const [said, setSaid] = useState('')
  const [playing, setPlaying] = useState(false)
  // null means "the latest point"; set when the user steps through the chart.
  const [picked, setPicked] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [checking, setChecking] = useState(false)
  const [report, setReport] = useState<SafetyReport | null>(null)
  const autoplayed = useRef(false)
  const lastTone = useRef(0)

  const speak = (text: string) => {
    setSaid(text)
    return say(text)
  }

  const candles = useQuery({
    queryKey: ['candles', target.id ?? target.mint, days],
    queryFn: () => (target.id ? getCoinCandles(target.id, days) : getTokenCandles(target.mint as string, days)),
    staleTime: 120_000,
  })
  const data = useMemo(() => candles.data ?? [], [candles.data])
  const sound = useMemo(() => (data.length ? sonify(data) : null), [data])

  const index = picked === null ? Math.max(0, data.length - 1) : Math.min(picked, Math.max(0, data.length - 1))

  useEffect(
    () => () => {
      stopSound()
      stopSpeaking()
    },
    [],
  )

  function show(next: Target) {
    setTarget(next)
    setPicked(null)
    setReport(null)
  }

  async function play() {
    if (!sound || playing) return
    setPlaying(true)
    try {
      await playWav(sound.wav, 'chart', {
        vibration: vibrationPattern(sound.marks),
        fallbackMs: sound.durationMs + 1500,
      })
    } finally {
      setPlaying(false)
    }
    void speak(chartAnswer(data, target.symbol, days))
  }

  useEffect(() => {
    if (params.play === '1' && sound && !autoplayed.current) {
      autoplayed.current = true
      void play()
    }
    // play() reads the latest state; this effect only needs to run when the sound is ready.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sound, params.play])

  /** Moves the cursor to a candle and plays its note, when it is a different candle. */
  function pick(next: number) {
    if (!data.length || !sound) return
    const clamped = Math.min(data.length - 1, Math.max(0, next))
    if (clamped === index && picked !== null) return
    setPicked(clamped)
    // A fast drag crosses many candles; let each note start before the next one replaces it.
    const now = Date.now()
    if (now - lastTone.current < 70) return
    lastTone.current = now
    void playWav(tone(sound.pitches[clamped]), 'step')
  }

  async function findOther() {
    const query = search.trim()
    if (!query) return
    if (isSolanaAddress(query)) {
      await showAddress(query)
      return
    }
    try {
      const [hit] = await searchCoins(query)
      if (!hit) {
        void speak(`I could not find ${query} on CoinGecko.`)
        return
      }
      show({ id: hit.id, symbol: hit.symbol, mint: assetById(hit.id)?.mint })
      void speak(`Showing ${hit.name}, ${hit.symbol}.`)
    } catch (error) {
      void speak(error instanceof DataError ? error.message : 'Search failed. Try again.')
    }
  }

  /** A pasted mint address: a listed coin gets its CoinGecko chart, anything else its pool's candles. */
  async function showAddress(mint: string) {
    const known = assetByMint(mint)
    if (known) {
      show({ id: known.id, symbol: known.symbol, mint })
      void speak(`Showing ${known.name}, ${known.symbol}.`)
      return
    }
    try {
      const token = (await getToken(mint)) as { data?: { attributes?: { name?: string; symbol?: string } } }
      const name = token.data?.attributes?.name || 'this token'
      const symbol = token.data?.attributes?.symbol || 'Token'
      const label = name.toLowerCase() === symbol.toLowerCase() ? symbol : `${name}, ${symbol}`
      show({ id: null, symbol, mint })
      void speak(`Showing ${label}, from its most traded pool on GeckoTerminal.`)
    } catch (error) {
      if (error instanceof DataError && error.status === 404) {
        void speak('CoinGecko knows no token at that address. Check that it is a token address, not a wallet.')
      } else {
        void speak(error instanceof DataError ? error.message : 'Search failed. Try again.')
      }
    }
  }

  async function checkToken() {
    setChecking(true)
    try {
      const mint = target.mint ?? (target.id ? await getSolanaMint(target.id) : null)
      if (!mint) {
        setReport(null)
        void speak(`${target.symbol} is not a Solana token, so there is no onchain data to check.`)
        return
      }
      const [info, token] = await Promise.all([getTokenInfo(mint), getToken(mint).catch(() => null)])
      const next = assessSafety(safetyFacts(info, token))
      setReport(next)
      setSaid('')
      void say(next.spoken)
    } catch (error) {
      void speak(error instanceof DataError ? error.message : 'Could not load the token data. Try again.')
    } finally {
      setChecking(false)
    }
  }

  const last = data[data.length - 1]
  const change = data.length ? (last.c / data[0].o - 1) * 100 : 0
  const range = days === 7 ? '7 days' : '24 hours'
  const pointText = data.length ? describeCandle(data, index, target.symbol) : ''

  return (
    <Screen title={`${target.symbol} chart`} footer={<Attribution onchain />}>
      <Choice
        label="Token"
        value={target.id ?? ''}
        onChange={(id) => {
          const asset = assetById(id)!
          show({ id: asset.id, symbol: asset.symbol, mint: asset.mint })
        }}
        options={ASSETS.filter((a) => QUICK.includes(a.id)).map((a) => ({ value: a.id, label: a.symbol }))}
      />
      <Choice
        label="Time range"
        value={days === 7 ? '7' : '1'}
        onChange={(value) => {
          setDays(value === '7' ? 7 : 1)
          setPicked(null)
        }}
        options={[
          { value: '1', label: '24 hours' },
          { value: '7', label: '7 days' },
        ]}
      />

      {candles.isLoading ? <Body>Loading the chart from CoinGecko…</Body> : null}
      {candles.error ? (
        <Body>{candles.error instanceof DataError ? candles.error.message : 'Could not load the chart.'}</Body>
      ) : null}

      {data.length ? (
        <>
          <View
            accessible
            accessibilityLabel={`${target.symbol} now ${formatUsd(last.c)}, ${spokenChange(change)} over ${range}`}
            style={styles.priceRow}
          >
            <Text style={[styles.price, { color: theme.text }]}>{formatUsd(last.c)}</Text>
            <Delta pct={change} suffix={` in ${range}`} large />
          </View>

          <PriceChart
            candles={data}
            index={index}
            onPick={pick}
            onStep={(delta) => pick(index + delta)}
            label={`${target.symbol} chart, point ${index + 1} of ${data.length}`}
            value={pointText}
            startLabel={`${range} ago`}
          />

          <BigButton
            label={playing ? 'Playing…' : 'Play chart'}
            detail="About 5 seconds of sound, then a spoken summary"
            hint="Higher notes mean higher prices. Clicks and vibrations mark the biggest moves."
            variant="primary"
            busy={playing}
            onPress={() => void play()}
            testID="play-chart"
          />

          <Card label={`Point ${index + 1} of ${data.length}: ${pointText}`}>
            <Text style={[styles.pointCaption, { color: theme.muted }]}>
              Point {index + 1} of {data.length}
            </Text>
            <Text style={[styles.pointText, { color: theme.text }]}>{pointText}</Text>
          </Card>
          <Row>
            <Half>
              <BigButton label="Earlier" onPress={() => pick(index - 1)} disabled={index === 0} />
            </Half>
            <Half>
              <BigButton label="Later" onPress={() => pick(index + 1)} disabled={index >= data.length - 1} />
            </Half>
          </Row>

          <BigButton
            label="Check this token"
            detail="Warning signs in GeckoTerminal’s onchain data"
            busy={checking}
            onPress={() => void checkToken()}
            testID="check-token"
          />
        </>
      ) : null}

      {report ? <TokenReport report={report} onRepeat={() => void say(report.spoken)} /> : null}
      <Said text={said} onRepeat={() => void say(said)} />

      <Field
        label="Another token"
        hint="Type a name or symbol, or paste a Solana token address, then choose Find"
        value={search}
        onChangeText={setSearch}
        autoCapitalize="none"
        onSubmitEditing={() => void findOther()}
      />
      <BigButton label="Find" onPress={() => void findOther()} disabled={!search.trim()} />
    </Screen>
  )
}

/** The token check on screen: each finding with the shape of how serious it is. */
function TokenReport({ report, onRepeat }: { report: SafetyReport; onRepeat: () => void }) {
  const theme = useTheme()
  const rows: { signal: SignalId; text: string }[] = [
    ...report.serious.map((text) => ({ signal: 'critical' as const, text })),
    ...report.caution.map((text) => ({ signal: 'caution' as const, text })),
    ...report.facts.map((text) => ({ signal: 'flat' as const, text })),
    ...report.unknowns.map((text) => ({ signal: 'unknown' as const, text: `Not known: ${text}.` })),
  ]
  const title = report.level.charAt(0).toUpperCase() + report.level.slice(1)
  return (
    <>
      <Heading>Token check</Heading>
      <Card label={report.spoken}>
        <View style={styles.fact}>
          <Mark signal={LEVEL_SIGNAL[report.level]} size={28} />
          <Text style={[styles.level, { color: theme.text }]}>{title}</Text>
        </View>
        {rows.map((row) => (
          <View key={row.text} style={styles.fact}>
            <Mark signal={row.signal} size={20} />
            <Text style={[styles.factText, { color: theme.text }]}>{row.text}</Text>
          </View>
        ))}
        <Text style={[styles.pointCaption, { color: theme.muted }]}>A summary of public data, not advice.</Text>
      </Card>
      <BigButton label="Hear the token check" onPress={onRepeat} />
    </>
  )
}

const styles = StyleSheet.create({
  priceRow: { flexDirection: 'row', alignItems: 'center', columnGap: 16, rowGap: 4, flexWrap: 'wrap' },
  price: { fontSize: 40, fontWeight: '800' },
  pointCaption: { fontSize: sizes.small, fontWeight: '700' },
  pointText: { fontSize: sizes.body, fontWeight: '600', lineHeight: sizes.body * 1.35 },
  fact: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 4 },
  level: { fontSize: sizes.button, fontWeight: '800', flex: 1 },
  factText: { fontSize: sizes.body, lineHeight: sizes.body * 1.35, fontWeight: '600', flex: 1 },
})
