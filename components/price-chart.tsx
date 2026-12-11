// The chart, for people who see it. Direction is carried by shape: a hollow candle rose, a
// solid candle fell (lib/chart-view.ts). Blue and orange repeat that for people who see colour;
// the chart reads the same in greyscale.
//
// It is drawn as an instrument. The point Earshot is reading is held in four corner brackets,
// the way a screen reader frames what it is speaking, and a dotted line carries its price across
// to a graduated scale on the right.
//
// The plot is also the control. Drag a finger across it to move the brackets and hear each
// point's note; with TalkBack on it is an adjustable control, so swiping up and down does the
// same. A touch that starts on the plot stays with the plot: to scroll the page, start the
// swipe above or below it.

import { useState } from 'react'
import { StyleSheet, Text, View, type DimensionValue, type GestureResponderEvent } from 'react-native'
import { useTheme } from '@/components/ui'
import { font, type as sizes } from '@/constants/theme'
import type { Candle } from '@/lib/chart'
import { barAt, barOfCandle, closeLevel, groupCandles, layoutBars, type Direction } from '@/lib/chart-view'
import { formatUsd } from '@/lib/format'

const PLOT_HEIGHT = 220
/** Room on each side of the bars for the brackets around the first and the last one. */
const PLOT_INSET = 12
const SCALE_WIDTH = 26
/** How far the brackets stand off the candle they hold: above and below, and to each side. */
const BRACKET_GAP = 8
const BRACKET_SIDE = 4
const BRACKET_ARM = 7
/** The least height the brackets frame, so a candle that barely moved is still clearly held. */
const BRACKET_MIN = 14
/** Graduations on the scale; every fifth is longer. */
const TICKS = 21
const DOT_PITCH = 6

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
  /** A touch or drag moved the brackets to this candle. */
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
  const stroke = Math.max(1.5, theme.line)
  const colourOf = (direction: Direction) =>
    direction === 'rise' ? theme.rise : direction === 'fall' ? theme.fall : theme.muted

  const touch = (event: GestureResponderEvent) => {
    const bar = bars[barAt(event.nativeEvent.locationX - PLOT_INSET, width - 2 * PLOT_INSET, bars.length)]
    if (bar) onPick(bar.to)
  }

  const held = boxes[selected]
  const level = held ? closeLevel(held) : null
  // The brackets' frame in dp: the candle's high to low, or a little more around a short one.
  const span = held ? (held.wickHeight / 100) * PLOT_HEIGHT : 0
  const frameHeight = Math.max(span, BRACKET_MIN)
  const frameTop = held ? (held.wickTop / 100) * PLOT_HEIGHT - (frameHeight - span) / 2 : 0
  const barWidth = bars.length ? Math.max(0, width - 2 * PLOT_INSET) / bars.length : 0
  // The dotted line starts clear of the brackets and ends at the scale.
  const leaderLeft = PLOT_INSET + (selected + 1) * barWidth + BRACKET_SIDE + 6
  const dots = width > 0 ? Math.max(0, Math.floor((width - leaderLeft) / DOT_PITCH)) : 0

  return (
    <View style={styles.block}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.end}>
        <Text style={[styles.small, { color: theme.muted }]}>High {formatUsd(high)}</Text>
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
        style={[styles.instrument, { borderColor: theme.border, borderBottomWidth: theme.line }]}
        testID="price-chart"
      >
        <View style={styles.plot} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
          {boxes.map((box, i) => {
            const colour = colourOf(box.direction)
            return (
              <View key={bars[i].t} style={styles.column}>
                <View
                  style={[
                    styles.wick,
                    {
                      top: pct(box.wickTop),
                      height: pct(box.wickHeight),
                      width: stroke,
                      marginLeft: -stroke / 2,
                      backgroundColor: colour,
                    },
                  ]}
                />
                <View
                  style={[
                    styles.body,
                    { top: pct(box.bodyTop), height: pct(box.bodyHeight) },
                    box.direction === 'rise'
                      ? { borderWidth: stroke, borderColor: colour, backgroundColor: theme.background }
                      : { backgroundColor: colour },
                  ]}
                />
                {i === selected ? (
                  <View style={[styles.held, { top: frameTop, height: frameHeight }]}>
                    {(['tl', 'tr', 'bl', 'br'] as const).map((corner) => (
                      <View
                        key={corner}
                        style={[
                          styles.arm,
                          corner[0] === 't'
                            ? { top: -BRACKET_GAP, borderTopWidth: 2 }
                            : { bottom: -BRACKET_GAP, borderBottomWidth: 2 },
                          corner[1] === 'l' ? { left: 0, borderLeftWidth: 2 } : { right: 0, borderRightWidth: 2 },
                          { borderColor: theme.text },
                        ]}
                      />
                    ))}
                  </View>
                ) : null}
              </View>
            )
          })}
          {level !== null && dots > 0 ? (
            <View style={[styles.leader, { top: pct(level), left: leaderLeft }]}>
              {Array.from({ length: dots }, (_, i) => (
                <View key={i} style={[styles.dot, { backgroundColor: theme.muted }]} />
              ))}
            </View>
          ) : null}
        </View>
        <View style={styles.scale}>
          {Array.from({ length: TICKS }, (_, i) => (
            <View
              key={i}
              style={[
                styles.tick,
                {
                  top: pct(5 + (i * 90) / (TICKS - 1)),
                  width: i % 5 === 0 ? 14 : 7,
                  height: theme.line,
                  backgroundColor: theme.border,
                },
              ]}
            />
          ))}
          {level !== null ? <View style={[styles.reading, { top: pct(level), backgroundColor: theme.text }]} /> : null}
        </View>
      </View>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.under}>
        <View style={styles.times}>
          <Text style={[styles.small, { color: theme.muted }]}>{startLabel}</Text>
          <Text style={[styles.small, { color: theme.muted }]}>Low {formatUsd(low)}</Text>
        </View>
        <View style={styles.legend}>
          <View style={styles.key}>
            <View style={[styles.sample, { borderWidth: stroke, borderColor: theme.rise }]} />
            <Text style={[styles.small, { color: theme.text }]}>Hollow: rose</Text>
          </View>
          <View style={styles.key}>
            <View style={[styles.sample, { backgroundColor: theme.fall }]} />
            <Text style={[styles.small, { color: theme.text }]}>Solid: fell</Text>
          </View>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  block: { gap: 6 },
  end: { flexDirection: 'row', justifyContent: 'flex-end' },
  small: { fontFamily: font.regular, fontSize: sizes.small },
  instrument: { height: PLOT_HEIGHT, flexDirection: 'row' },
  plot: { flex: 1, flexDirection: 'row', paddingHorizontal: PLOT_INSET },
  column: { flex: 1, height: '100%' },
  wick: { position: 'absolute', left: '50%' },
  body: { position: 'absolute', left: '16%', right: '16%', minHeight: 3, borderRadius: 1 },
  held: { position: 'absolute', left: -BRACKET_SIDE, right: -BRACKET_SIDE },
  arm: { position: 'absolute', width: BRACKET_ARM, height: BRACKET_ARM },
  leader: { position: 'absolute', right: 0, height: 2, marginTop: -1, flexDirection: 'row', overflow: 'hidden' },
  dot: { width: 2, height: 2, borderRadius: 1, marginRight: DOT_PITCH - 2 },
  scale: { width: SCALE_WIDTH },
  tick: { position: 'absolute', right: 0 },
  reading: { position: 'absolute', right: 0, width: SCALE_WIDTH, height: 2, marginTop: -1 },
  under: { gap: 10 },
  times: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 16 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 24, rowGap: 6 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sample: { width: 12, height: 20, borderRadius: 1 },
})
