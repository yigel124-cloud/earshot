// The chart, for people who see it. Direction is carried by shape: a hollow candle rose, a
// solid candle fell (lib/chart-view.ts). Blue and orange repeat that for people who see colour;
// the chart reads the same in greyscale.
//
// The plot is also the control. Drag a finger across it to move the cursor and hear each
// point's note; with TalkBack on it is an adjustable control, so swiping up and down does the
// same. A touch that starts on the plot stays with the plot: to scroll the page, start the
// swipe above or below it.

import { useState } from 'react'
import { StyleSheet, Text, View, type DimensionValue, type GestureResponderEvent } from 'react-native'
import { useTheme } from '@/components/ui'
import { type as sizes } from '@/constants/theme'
import type { Candle } from '@/lib/chart'
import { barAt, barOfCandle, groupCandles, layoutBars, type Direction } from '@/lib/chart-view'
import { formatUsd } from '@/lib/format'

const PLOT_HEIGHT = 200
const PLOT_BORDER = 2
const PLOT_PADDING = 4
/** From the plot's edge to where the first bar starts. */
const PLOT_INSET = PLOT_BORDER + PLOT_PADDING

function pct(value: number): DimensionValue {
  return `${value}%`
}

export function PriceChart({
  candles,
  index,
  onPick,
  onStep,
  label,
  value,
  startLabel,
}: {
  candles: Candle[]
  /** The selected candle. */
  index: number
  /** A touch or drag moved the cursor to this candle. */
  onPick: (index: number) => void
  /** TalkBack's swipe up or down: one candle later or earlier. */
  onStep: (delta: number) => void
  /** What the control is, for TalkBack: "SOL chart, point 12 of 48". */
  label: string
  /** The selected point in words. */
  value: string
  /** Where the left edge is in time: "24 hours ago". */
  startLabel: string
}) {
  const theme = useTheme()
  const [width, setWidth] = useState(0)
  const bars = groupCandles(candles)
  const { boxes, low, high } = layoutBars(bars)
  const selected = barOfCandle(index, bars)
  const colourOf = (direction: Direction) =>
    direction === 'rise' ? theme.rise : direction === 'fall' ? theme.fall : theme.muted

  const touch = (event: GestureResponderEvent) => {
    const bar = bars[barAt(event.nativeEvent.locationX - PLOT_INSET, width - 2 * PLOT_INSET, bars.length)]
    if (bar) onPick(bar.to)
  }

  return (
    <View style={styles.block}>
      <View style={styles.edge} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text style={[styles.edgeText, { color: theme.muted }]}>High {formatUsd(high)}</Text>
      </View>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityHint="Swipe up or down to move through the chart. Each point plays its note."
        accessibilityValue={{ text: value }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => onStep(event.nativeEvent.actionName === 'increment' ? 1 : -1)}
        pointerEvents="box-only"
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(event) => {
          touch(event)
          // True keeps the gesture here. A finger dragged across the chart drifts up and down, and
          // without this the page would take the drag over as a scroll part of the way across.
          return true
        }}
        onResponderTerminationRequest={() => false}
        onResponderMove={touch}
        onResponderRelease={touch}
        style={[styles.plot, { borderColor: theme.border, backgroundColor: theme.surface }]}
        testID="price-chart"
      >
        {boxes.map((box, i) => {
          const colour = colourOf(box.direction)
          return (
            <View key={bars[i].t} style={styles.column}>
              {i === selected ? <View style={[styles.cursor, { borderColor: theme.accent }]} /> : null}
              <View
                style={[styles.wick, { top: pct(box.wickTop), height: pct(box.wickHeight), backgroundColor: colour }]}
              />
              <View
                style={[
                  styles.body,
                  { top: pct(box.bodyTop), height: pct(box.bodyHeight) },
                  box.direction === 'rise'
                    ? { borderWidth: 2, borderColor: colour, backgroundColor: theme.surface }
                    : { backgroundColor: colour },
                ]}
              />
            </View>
          )
        })}
      </View>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.under}>
        <View style={styles.edge}>
          <Text style={[styles.edgeText, { color: theme.muted }]}>Low {formatUsd(low)}</Text>
        </View>
        <View style={styles.times}>
          <Text style={[styles.edgeText, { color: theme.muted }]}>{startLabel}</Text>
          <Text style={[styles.edgeText, { color: theme.muted }]}>now</Text>
        </View>
        <View style={styles.legend}>
          <View style={styles.key}>
            <View style={[styles.sample, { borderWidth: 2, borderColor: theme.rise }]} />
            <Text style={[styles.keyText, { color: theme.text }]}>Hollow: rose</Text>
          </View>
          <View style={styles.key}>
            <View style={[styles.sample, { backgroundColor: theme.fall }]} />
            <Text style={[styles.keyText, { color: theme.text }]}>Solid: fell</Text>
          </View>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  block: { gap: 6 },
  edge: { flexDirection: 'row', justifyContent: 'flex-end' },
  edgeText: { fontSize: sizes.small, fontWeight: '600' },
  plot: {
    height: PLOT_HEIGHT,
    flexDirection: 'row',
    borderWidth: PLOT_BORDER,
    borderRadius: 12,
    paddingHorizontal: PLOT_PADDING,
    overflow: 'hidden',
  },
  column: { flex: 1, height: '100%' },
  cursor: { position: 'absolute', top: 2, bottom: 2, left: 0, right: 0, borderWidth: 2, borderRadius: 6 },
  wick: { position: 'absolute', left: '50%', marginLeft: -1, width: 2 },
  body: { position: 'absolute', left: '14%', right: '14%', minHeight: 3, borderRadius: 2 },
  under: { gap: 6 },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 24, rowGap: 6, marginTop: 2 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sample: { width: 16, height: 24, borderRadius: 2 },
  keyText: { fontSize: sizes.small, fontWeight: '700' },
})
