// Earshot's building blocks. Every control has a role, a label and, where the result is not
// obvious, a hint. Decorative pieces are hidden from TalkBack. Nothing relies on colour alone:
// every state is in a word and a shape too (lib/signals.ts).

import { useRouter } from 'expo-router'
import { PropsWithChildren, ReactNode } from 'react'
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type AccessibilityRole,
  type TextInputProps,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Glyph } from '@/components/glyph'
import { palettes, TOUCH, type, type Palette } from '@/constants/theme'
import { formatPercent, spokenChange } from '@/lib/format'
import { changeSignal, SIGNALS, type Shape, type SignalId } from '@/lib/signals'
import { useStore } from '@/lib/store'

export function useTheme(): Palette {
  const { settings } = useStore()
  return settings.highContrast ? palettes.dark : palettes.light
}

export function Screen({
  title,
  children,
  back = true,
  footer,
}: PropsWithChildren<{ title: string; back?: boolean; footer?: ReactNode }>) {
  const theme = useTheme()
  const router = useRouter()
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.background }]} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          {back ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              accessibilityHint="Returns to the previous screen"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              style={({ pressed }) => [
                styles.back,
                { borderColor: theme.border, backgroundColor: pressed ? theme.surface : 'transparent' },
              ]}
            >
              <Text style={[styles.backText, { color: theme.text }]}>‹ Back</Text>
            </Pressable>
          ) : null}
          <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
            {title}
          </Text>
        </View>
        {children}
        {footer}
      </ScrollView>
    </SafeAreaView>
  )
}

export function Heading({ children }: PropsWithChildren) {
  const theme = useTheme()
  return (
    <Text accessibilityRole="header" style={[styles.heading, { color: theme.text }]}>
      {children}
    </Text>
  )
}

export function Body({ children, muted, style }: PropsWithChildren<{ muted?: boolean; style?: object }>) {
  const theme = useTheme()
  return <Text style={[styles.body, { color: muted ? theme.muted : theme.text }, style]}>{children}</Text>
}

type Variant = 'primary' | 'secondary' | 'danger'

export function BigButton({
  label,
  hint,
  onPress,
  variant = 'secondary',
  disabled = false,
  busy = false,
  detail,
  shape,
  testID,
}: {
  label: string
  hint?: string
  onPress: () => void
  variant?: Variant
  disabled?: boolean
  busy?: boolean
  /** A second line under the label, read as part of it. */
  detail?: string
  /** A shape in front of the label, in the label's own colour. */
  shape?: Shape
  testID?: string
}) {
  const theme = useTheme()
  const fill = variant === 'primary' ? theme.accent : variant === 'danger' ? theme.critical : theme.surface
  const ink = variant === 'primary' ? theme.onAccent : variant === 'danger' ? theme.onCritical : theme.text
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={detail ? `${label}. ${detail}` : label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: fill,
          borderColor: variant === 'secondary' ? theme.border : fill,
          opacity: disabled ? 0.45 : pressed ? 0.8 : 1,
        },
      ]}
    >
      <View style={styles.buttonRow} importantForAccessibility="no-hide-descendants">
        {busy ? (
          <ActivityIndicator color={ink} />
        ) : shape ? (
          <Glyph shape={shape} colour={ink} on={fill} size={24} />
        ) : null}
        <View style={styles.buttonTexts}>
          <Text style={[styles.buttonLabel, { color: ink }]}>{label}</Text>
          {detail ? <Text style={[styles.buttonDetail, { color: ink }]}>{detail}</Text> : null}
        </View>
      </View>
    </Pressable>
  )
}

/** A block read by TalkBack as one stop, with `label` as what it says. */
export function Card({ label, children, role }: PropsWithChildren<{ label?: string; role?: AccessibilityRole }>) {
  const theme = useTheme()
  return (
    <View
      accessible={Boolean(label)}
      accessibilityLabel={label}
      accessibilityRole={role}
      style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}
    >
      {children}
    </View>
  )
}

/** Two controls side by side; they stack when the text is too large to fit. */
export function Row({ children }: PropsWithChildren) {
  return <View style={styles.row}>{children}</View>
}

export function Half({ children }: PropsWithChildren) {
  return <View style={styles.half}>{children}</View>
}

/** A labelled text field: the label is visible and is also what TalkBack reads. */
export function Field({ label, hint, ...props }: TextInputProps & { label: string; hint?: string }) {
  const theme = useTheme()
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: theme.text }]} importantForAccessibility="no">
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint}
        placeholderTextColor={theme.muted}
        style={[styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.surface }]}
        {...props}
      />
    </View>
  )
}

/** Two or more choices where one is selected, e.g. 24 hours or 7 days. */
export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
  caption = false,
}: {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  /** Show the label above the choices too, where the choices alone do not say what they set. */
  caption?: boolean
}) {
  const theme = useTheme()
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.choice}>
      {caption ? (
        <Text style={[styles.choiceCaption, { color: theme.text }]} importantForAccessibility="no">
          {label}
        </Text>
      ) : null}
      {options.map((option) => {
        const selected = option.value === value
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected, checked: selected }}
            onPress={() => onChange(option.value)}
            style={[
              styles.choiceItem,
              { borderColor: theme.border, backgroundColor: selected ? theme.accent : theme.surface },
            ]}
          >
            <Text style={[styles.choiceText, { color: selected ? theme.onAccent : theme.text }]}>
              {selected ? `✓ ${option.label}` : option.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

/** What Earshot last said, on screen, so it can be read again at any pace. */
export function Said({ text, onRepeat }: { text: string; onRepeat?: () => void }) {
  const theme = useTheme()
  if (!text) return null
  return (
    <View style={[styles.said, { borderColor: theme.accent, backgroundColor: theme.surface }]}>
      <Text style={[styles.body, { color: theme.text }]} selectable>
        {text}
      </Text>
      {onRepeat ? <BigButton label="Say it again" onPress={onRepeat} /> : null}
    </View>
  )
}

/** A signal's shape in its colour. Decorative: the word beside it is what TalkBack reads. */
export function Mark({ signal, size, on }: { signal: SignalId; size?: number; on?: string }) {
  const theme = useTheme()
  const { shape, colour } = SIGNALS[signal]
  return <Glyph shape={shape} colour={theme[colour]} on={on ?? theme.surface} size={size} />
}

/**
 * A signal with its word and, optionally, a sentence: "◆ Check: you have not sent to this
 * address before". TalkBack reads the word and the sentence as one stop.
 */
export function Notice({
  signal,
  title,
  text,
  label,
}: {
  signal: SignalId
  title?: string
  text?: string
  /** What TalkBack says, when the word and the sentence together would repeat themselves. */
  label?: string
}) {
  const theme = useTheme()
  const word = title ?? SIGNALS[signal].word
  const colour = theme[SIGNALS[signal].colour]
  return (
    <View
      accessible
      accessibilityRole={signal === 'critical' || signal === 'caution' ? 'alert' : 'text'}
      accessibilityLabel={label ?? (text ? `${word}: ${text}` : word)}
      style={[styles.notice, { backgroundColor: theme.surface, borderColor: colour }]}
    >
      <View style={styles.noticeHead}>
        <Mark signal={signal} size={26} />
        <Text style={[styles.noticeTitle, { color: theme.text }]}>{word}</Text>
      </View>
      {text ? <Text style={[styles.noticeText, { color: theme.text }]}>{text}</Text> : null}
    </View>
  )
}

/**
 * A percentage change as a shape, a sign and a number: "▲ +2.4%". The shape carries the
 * direction, so it reads the same without colour. Inside a labelled Card, leave it to the card's
 * label; on its own it speaks "up 2.4 percent".
 */
export function Delta({ pct, suffix = '', large = false }: { pct: number | null; suffix?: string; large?: boolean }) {
  const theme = useTheme()
  const signal = changeSignal(pct)
  const text = pct === null ? 'no change data' : `${formatPercent(pct)}${suffix}`
  return (
    <View
      accessible
      accessibilityLabel={pct === null ? 'No change data' : `${spokenChange(pct)}${suffix}`}
      style={styles.delta}
    >
      <Mark signal={signal} size={large ? 24 : 18} on={theme.background} />
      <Text style={[large ? styles.deltaLarge : styles.deltaText, { color: theme.text }]}>{text}</Text>
    </View>
  )
}

/** A label and its value, stacked: one line of a summary or a receipt. */
export function Line({ label, value }: { label: string; value: string }) {
  const theme = useTheme()
  return (
    <View style={styles.line}>
      <Text style={[styles.lineLabel, { color: theme.muted }]}>{label}</Text>
      <Text style={[styles.lineValue, { color: theme.text }]}>{value}</Text>
    </View>
  )
}

/** CoinGecko attribution, as its attribution guide asks, on every screen that shows its data. */
export function Attribution({ onchain = false }: { onchain?: boolean }) {
  const theme = useTheme()
  const link = (text: string, url: string) => (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={text}
      accessibilityHint="Opens the website in your browser"
      onPress={() => void Linking.openURL(url)}
      style={styles.link}
    >
      <Text style={[styles.linkText, { color: theme.text }]}>{text}</Text>
    </Pressable>
  )
  return (
    <View style={styles.attribution}>
      {link('Data provided by CoinGecko', 'https://www.coingecko.com')}
      {onchain ? link('On-chain data provided by GeckoTerminal', 'https://www.geckoterminal.com') : null}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 18, gap: 16, paddingBottom: 48 },
  header: { gap: 10 },
  back: {
    alignSelf: 'flex-start',
    minHeight: 52,
    minWidth: 96,
    paddingHorizontal: 16,
    borderWidth: 2,
    borderRadius: 12,
    justifyContent: 'center',
  },
  backText: { fontSize: type.button, fontWeight: '700' },
  title: { fontSize: type.title, fontWeight: '800' },
  heading: { fontSize: type.heading, fontWeight: '800', marginTop: 8 },
  body: { fontSize: type.body, lineHeight: type.body * 1.4 },
  button: {
    minHeight: TOUCH,
    flexGrow: 1,
    borderWidth: 2,
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 14,
    justifyContent: 'center',
  },
  buttonRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  buttonTexts: { flex: 1, gap: 4 },
  buttonLabel: { fontSize: type.button, fontWeight: '800' },
  buttonDetail: { fontSize: type.small, fontWeight: '500' },
  card: { borderWidth: 2, borderRadius: 16, padding: 16, gap: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  half: { flexGrow: 1, flexBasis: 140 },
  field: { gap: 6 },
  fieldLabel: { fontSize: type.small, fontWeight: '700' },
  input: { minHeight: TOUCH, borderWidth: 2, borderRadius: 12, paddingHorizontal: 14, fontSize: type.body },
  choice: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  choiceItem: {
    minHeight: 56,
    minWidth: 120,
    borderWidth: 2,
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: 'center',
    flexGrow: 1,
  },
  choiceText: { fontSize: type.button, fontWeight: '700', textAlign: 'center' },
  choiceCaption: { fontSize: type.small, fontWeight: '700', width: '100%', marginBottom: -4 },
  said: { borderWidth: 3, borderRadius: 16, padding: 16, gap: 12 },
  notice: { borderWidth: 3, borderRadius: 16, padding: 16, gap: 8 },
  noticeHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  noticeTitle: { fontSize: type.button, fontWeight: '800', flexShrink: 1 },
  noticeText: { fontSize: type.body, lineHeight: type.body * 1.35, fontWeight: '600' },
  delta: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  deltaText: { fontSize: type.small, fontWeight: '700', flexShrink: 1 },
  deltaLarge: { fontSize: 24, fontWeight: '800', flexShrink: 1 },
  line: { gap: 2, paddingVertical: 4 },
  lineLabel: { fontSize: type.small, fontWeight: '700' },
  lineValue: { fontSize: type.body, fontWeight: '600' },
  attribution: { gap: 4, marginTop: 12 },
  link: { minHeight: 48, justifyContent: 'center' },
  linkText: { fontSize: type.small, textDecorationLine: 'underline', fontWeight: '600' },
})
