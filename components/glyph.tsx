// The shapes of Earshot's signals (lib/signals.ts), drawn from plain boxes so they need no
// icon font and look the same on every phone. A shape is always shown beside its word and is
// hidden from TalkBack, which reads the word.

import { PixelRatio, StyleSheet, Text, View } from 'react-native'
import { font } from '@/constants/theme'
import type { Shape } from '@/lib/signals'

interface GlyphProps {
  shape: Shape
  /** The shape's own colour. */
  colour: string
  /** Colour of a mark drawn on top of a filled shape: the surface behind the glyph. */
  on: string
  /** Size in dp at the default font size; grows with the system font size. */
  size?: number
}

export function Glyph({ shape, colour, on, size = 22 }: GlyphProps) {
  const s = Math.round(size * Math.min(Math.max(PixelRatio.getFontScale(), 1), 1.6))
  return (
    <View
      style={[styles.box, { width: s, height: s }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {draw(shape, s, colour, on)}
    </View>
  )
}

function triangle(s: number, colour: string, up: boolean, scale = 1) {
  const half = s * 0.5 * scale
  const height = s * 0.84 * scale
  return (
    <View
      style={[
        styles.triangle,
        { borderLeftWidth: half, borderRightWidth: half },
        up
          ? { borderBottomWidth: height, borderBottomColor: colour }
          : { borderTopWidth: height, borderTopColor: colour },
      ]}
    />
  )
}

/** An arrow with a stem, standing in a tray: money going in (down) or out (up). */
function arrow(s: number, colour: string, down: boolean) {
  const stem = <View style={{ width: s * 0.16, height: s * 0.3, backgroundColor: colour }} />
  const head = triangle(s, colour, !down, 0.42)
  return (
    <>
      <View style={[styles.arrow, { top: 0, height: s * 0.7 }]}>
        {down ? stem : head}
        {down ? head : stem}
      </View>
      <View
        style={[
          styles.tray,
          {
            height: s * 0.3,
            borderColor: colour,
            borderWidth: s * 0.12,
            borderBottomLeftRadius: s * 0.14,
            borderBottomRightRadius: s * 0.14,
          },
        ]}
      />
    </>
  )
}

function mark(s: number, colour: string, char: string, scale: number) {
  return (
    <Text
      allowFontScaling={false}
      style={[styles.mark, { color: colour, fontSize: s * scale, lineHeight: s * scale * 1.15 }]}
    >
      {char}
    </Text>
  )
}

function draw(shape: Shape, s: number, colour: string, on: string) {
  switch (shape) {
    case 'triangle-up':
      return triangle(s, colour, true)
    case 'triangle-down':
      return triangle(s, colour, false)
    case 'bar':
      return <View style={{ width: s * 0.86, height: s * 0.26, borderRadius: s * 0.13, backgroundColor: colour }} />
    case 'check':
      return (
        <View style={[styles.box, { width: s, height: s, borderRadius: s / 2, backgroundColor: colour }]}>
          <View
            style={{
              width: s * 0.3,
              height: s * 0.52,
              borderRightWidth: s * 0.13,
              borderBottomWidth: s * 0.13,
              borderColor: on,
              marginTop: -s * 0.1,
              transform: [{ rotate: '45deg' }],
            }}
          />
        </View>
      )
    case 'arrow-in':
      return arrow(s, colour, true)
    case 'arrow-out':
      return arrow(s, colour, false)
    case 'ring':
      return (
        <View
          style={{
            width: s * 0.88,
            height: s * 0.88,
            borderRadius: s * 0.44,
            borderWidth: s * 0.14,
            borderColor: colour,
          }}
        />
      )
    case 'diamond':
      return (
        <>
          <View
            style={{
              width: s * 0.74,
              height: s * 0.74,
              borderRadius: s * 0.1,
              backgroundColor: colour,
              transform: [{ rotate: '45deg' }],
            }}
          />
          <View style={styles.over}>{mark(s, on, '!', 0.66)}</View>
        </>
      )
    case 'cross':
      return (
        <View
          style={[styles.box, { width: s * 0.94, height: s * 0.94, borderRadius: s * 0.2, backgroundColor: colour }]}
        >
          {['45deg', '-45deg'].map((angle) => (
            <View
              key={angle}
              style={[
                styles.stroke,
                {
                  width: s * 0.14,
                  height: s * 0.62,
                  borderRadius: s * 0.07,
                  backgroundColor: on,
                  transform: [{ rotate: angle }],
                },
              ]}
            />
          ))}
        </View>
      )
    case 'question':
      return (
        <View
          style={[
            styles.box,
            { width: s * 0.94, height: s * 0.94, borderRadius: s * 0.47, borderWidth: s * 0.11, borderColor: colour },
          ]}
        >
          {mark(s, colour, '?', 0.58)}
        </View>
      )
  }
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  triangle: { width: 0, height: 0, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  arrow: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'flex-end' },
  tray: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: 0 },
  over: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  mark: { fontFamily: font.semibold, textAlign: 'center', includeFontPadding: false },
  stroke: { position: 'absolute' },
})
