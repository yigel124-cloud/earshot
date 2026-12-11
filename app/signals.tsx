// The Signals guide. Every signal Earshot uses, with its shape and its word, to try out: tap
// one to hear its sound, feel its vibration and hear what it means. The second half shows how
// the signal colours look with different colour vision, so anyone can check that the shapes,
// not the colours, carry the meaning.

import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Glyph } from '@/components/glyph'
import { Body, Choice, Heading, Mark, Said, Screen, useTheme } from '@/components/ui'
import { TOUCH, type as sizes } from '@/constants/theme'
import { simulate, VISIONS, type Vision } from '@/lib/colour'
import { signal as play } from '@/lib/feedback'
import { rhythm, SIGNAL_ORDER, SIGNALS, type Signal, type SignalId } from '@/lib/signals'
import { say } from '@/lib/speech'

/** Signals whose colour is part of how they are told apart by people who see colour. */
const COLOURED: SignalId[] = ['rise', 'fall', 'good', 'caution', 'critical']

function describe(signal: Signal): string {
  const parts = [`${signal.word}. ${signal.meaning}`, `Shape: ${signal.shapeName}.`]
  if (signal.vibration.length) parts.push(`Vibration: ${rhythm(signal.vibration).replace(/ /g, ', ')}.`)
  return parts.join(' ')
}

export default function SignalsScreen() {
  const theme = useTheme()
  const [vision, setVision] = useState<Vision>('typical')
  const [said, setSaid] = useState('')

  async function tryOut(id: SignalId) {
    const text = describe(SIGNALS[id])
    setSaid(text)
    await play(id)
    void say(text)
  }

  const surface = simulate(theme.surface, vision)
  const note = VISIONS.find((entry) => entry.id === vision)?.note ?? ''

  return (
    <Screen title="Signals guide">
      <Body>
        Earshot tells you each thing four ways at once: a shape, a word, a sound and a vibration. Colour is added for
        people who see it and is never the only sign. Choose a signal to try it.
      </Body>

      {SIGNAL_ORDER.map((id) => {
        const signal = SIGNALS[id]
        const felt = signal.vibration.length ? rhythm(signal.vibration).replace(/ /g, ', ') : null
        return (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={`${signal.word}. ${signal.meaning}`}
            accessibilityHint={
              signal.notes.length ? 'Plays its sound and vibration, then describes it' : 'Describes its shape'
            }
            onPress={() => void tryOut(id)}
            style={({ pressed }) => [
              styles.item,
              { backgroundColor: theme.surface, borderColor: theme.border, opacity: pressed ? 0.8 : 1 },
            ]}
            testID={`signal-${id}`}
          >
            <View importantForAccessibility="no-hide-descendants" style={styles.itemRow}>
              <Mark signal={id} size={32} />
              <View style={styles.itemTexts}>
                <Text style={[styles.word, { color: theme.text }]}>{signal.word}</Text>
                <Text style={[styles.meaning, { color: theme.text }]}>{signal.meaning}</Text>
                <Text style={[styles.felt, { color: theme.muted }]}>
                  {felt ? `A sound, and a vibration: ${felt}` : 'Shown only: no sound or vibration'}
                </Text>
              </View>
            </View>
          </Pressable>
        )
      })}
      <Said text={said} onRepeat={() => void say(said)} />

      <Heading>With different colour vision</Heading>
      <Body muted>
        A simulation of how the signal colours look, for checking the design. It is an estimate, not a test of your
        eyes.
      </Body>
      <Choice
        label="Colour vision"
        caption
        value={vision}
        onChange={setVision}
        options={VISIONS.map((entry) => ({ value: entry.id, label: entry.label }))}
      />
      <View
        accessible
        accessibilityLabel={`${note}. Each signal keeps its own shape and word: ${COLOURED.map((id) => `${SIGNALS[id].word}, ${SIGNALS[id].shapeName}`).join('; ')}.`}
        style={[styles.swatches, { backgroundColor: surface, borderColor: simulate(theme.border, vision) }]}
      >
        {COLOURED.map((id) => (
          <View key={id} style={styles.swatch}>
            <Glyph
              shape={SIGNALS[id].shape}
              colour={simulate(theme[SIGNALS[id].colour], vision)}
              on={surface}
              size={36}
            />
            <Text style={[styles.swatchWord, { color: simulate(theme.text, vision) }]}>{SIGNALS[id].word}</Text>
          </View>
        ))}
      </View>
      <Body muted>{note}. The shapes and words stay the same, whatever the colours become.</Body>
    </Screen>
  )
}

const styles = StyleSheet.create({
  item: { minHeight: TOUCH, borderWidth: 2, borderRadius: 16, padding: 14, justifyContent: 'center' },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  itemTexts: { flex: 1, gap: 2 },
  word: { fontSize: sizes.button, fontWeight: '800' },
  meaning: { fontSize: sizes.small, fontWeight: '600', lineHeight: sizes.small * 1.35 },
  felt: { fontSize: sizes.small, fontWeight: '600' },
  swatches: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
    rowGap: 16,
    columnGap: 8,
    borderWidth: 2,
    borderRadius: 16,
    paddingVertical: 20,
    paddingHorizontal: 10,
  },
  swatch: { alignItems: 'center', gap: 8, minWidth: 56 },
  swatchWord: { fontSize: sizes.small, fontWeight: '800' },
})
