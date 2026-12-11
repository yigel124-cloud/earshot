import { useQuery } from '@tanstack/react-query'
import { useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Attribution, BigButton, Body, Choice, Field, Heading, Said, Screen, useTheme } from '@/components/ui'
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
import { formatPercent, formatUsd } from '@/lib/format'
import { assessSafety, safetyFacts } from '@/lib/safety'
import { sonify, tone, vibrationPattern } from '@/lib/sonify'
import { say, stopSpeaking } from '@/lib/speech'

const QUICK = ['solana', 'seeker', 'jupiter-exchange-solana', 'bonk', 'dogwifcoin', 'jito-governance-token']

interface Target {
  /** CoinGecko coin id; null for a token CoinGecko only knows onchain, charted from its pools. */
  id: string | null
  symbol: string
  mint?: string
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
  const autoplayed = useRef(false)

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

  function step(delta: number) {
    if (!data.length || !sound) return
    const next = Math.min(data.length - 1, Math.max(0, index + delta))
    setPicked(next)
    void playWav(tone(sound.pitches[next]), 'step')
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
      setTarget({ id: hit.id, symbol: hit.symbol, mint: assetById(hit.id)?.mint })
      setPicked(null)
      void speak(`Showing ${hit.name}, ${hit.symbol}.`)
    } catch (error) {
      void speak(error instanceof DataError ? error.message : 'Search failed. Try again.')
    }
  }

  /** A pasted mint address: a listed coin gets its CoinGecko chart, anything else its pool's candles. */
  async function showAddress(mint: string) {
    const known = assetByMint(mint)
    if (known) {
      setTarget({ id: known.id, symbol: known.symbol, mint })
      setPicked(null)
      void speak(`Showing ${known.name}, ${known.symbol}.`)
      return
    }
    try {
      const token = (await getToken(mint)) as { data?: { attributes?: { name?: string; symbol?: string } } }
      const name = token.data?.attributes?.name || 'this token'
      const symbol = token.data?.attributes?.symbol || 'Token'
      const label = name.toLowerCase() === symbol.toLowerCase() ? symbol : `${name}, ${symbol}`
      setTarget({ id: null, symbol, mint })
      setPicked(null)
      void speak(`Showing ${label}, from its most traded pool on GeckoTerminal.`)
    } catch (error) {
      if (error instanceof DataError && error.status === 404) {
        void speak('CoinGecko knows no token at that address. Check that it is a token address, not a wallet.')
      } else {
        void speak(error instanceof DataError ? error.message : 'Search failed. Try again.')
      }
    }
  }

  async function checkSafety() {
    setChecking(true)
    try {
      const mint = target.mint ?? (target.id ? await getSolanaMint(target.id) : null)
      if (!mint) {
        void speak(`${target.symbol} is not a Solana token, so there is no onchain safety data for it.`)
        return
      }
      const [info, token] = await Promise.all([getTokenInfo(mint), getToken(mint).catch(() => null)])
      void speak(assessSafety(safetyFacts(info, token)).spoken)
    } catch (error) {
      void speak(error instanceof DataError ? error.message : 'Could not load safety data. Try again.')
    } finally {
      setChecking(false)
    }
  }

  const closes = data.map((c) => c.c)
  const min = Math.min(...closes)
  const max = Math.max(...closes)
  const last = data[data.length - 1]
  const change = data.length ? (last.c / data[0].o - 1) * 100 : 0
  const pointText = data.length ? describeCandle(data, index, target.symbol) : ''

  return (
    <Screen title={`${target.symbol} chart`} footer={<Attribution onchain />}>
      <Choice
        label="Token"
        value={target.id ?? ''}
        onChange={(id) => {
          const asset = assetById(id)!
          setTarget({ id: asset.id, symbol: asset.symbol, mint: asset.mint })
          setPicked(null)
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
            accessibilityLabel={`${target.symbol} now ${formatUsd(last.c)}, ${formatPercent(change)} over ${days === 7 ? '7 days' : '24 hours'}`}
            style={styles.priceRow}
          >
            <Text style={[styles.price, { color: theme.text }]}>{formatUsd(last.c)}</Text>
            <Text style={[styles.change, { color: change >= 0 ? theme.ok : theme.danger }]}>
              {change >= 0 ? '▲' : '▼'} {formatPercent(change)}
            </Text>
          </View>

          <View
            style={[styles.spark, { borderColor: theme.border }]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {data.map((candle, i) => (
              <View
                key={candle.t}
                style={{
                  flex: 1,
                  marginHorizontal: 0.5,
                  height: `${max > min ? 8 + ((candle.c - min) / (max - min)) * 92 : 50}%`,
                  backgroundColor: i === index ? theme.accent : theme.text,
                  opacity: i === index ? 1 : 0.55,
                }}
              />
            ))}
          </View>

          <BigButton
            label={playing ? 'Playing…' : 'Play chart'}
            detail="About 5 seconds of sound, then a spoken summary"
            hint="Higher notes mean higher prices. Clicks and vibrations mark the biggest moves."
            variant="primary"
            busy={playing}
            onPress={() => void play()}
            testID="play-chart"
          />

          <Heading>Explore point by point</Heading>
          <View
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={`${target.symbol} chart, point ${index + 1} of ${data.length}`}
            accessibilityHint="Swipe up or down to move through the chart. Each point plays its note."
            accessibilityValue={{ text: pointText }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(event) => step(event.nativeEvent.actionName === 'increment' ? 1 : -1)}
            style={[styles.explorer, { borderColor: theme.accent, backgroundColor: theme.surface }]}
          >
            <Text style={[styles.pointText, { color: theme.text }]}>
              Point {index + 1} of {data.length}: {pointText}
            </Text>
          </View>
          <View style={styles.row}>
            <View style={styles.half}>
              <BigButton label="Earlier" onPress={() => step(-1)} disabled={index === 0} />
            </View>
            <View style={styles.half}>
              <BigButton label="Later" onPress={() => step(1)} disabled={index >= data.length - 1} />
            </View>
          </View>

          <BigButton
            label="Is it safe?"
            detail="Onchain warning signs from GeckoTerminal"
            busy={checking}
            onPress={() => void checkSafety()}
          />
        </>
      ) : null}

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

const styles = StyleSheet.create({
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 14, flexWrap: 'wrap' },
  price: { fontSize: 40, fontWeight: '800' },
  change: { fontSize: 24, fontWeight: '800' },
  spark: { height: 120, flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 2, paddingHorizontal: 2 },
  explorer: { borderWidth: 3, borderRadius: 16, padding: 16, minHeight: 64, justifyContent: 'center' },
  pointText: { fontSize: 20, fontWeight: '600' },
  row: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
})
