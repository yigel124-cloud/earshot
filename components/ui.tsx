// Earshot's building blocks. Every control has a role, a label and, where the result is not
// obvious, a hint. Decorative pieces are hidden from TalkBack. Nothing relies on colour alone:
// every state is in a word and a shape too (lib/signals.ts).
//
// The form of a thing says what it is:
//   a rounded button   does something (BigButton). One per screen is filled; the rest are outlines.
//   a row with a ›     goes somewhere (NavRow, in a List).
//   a pair of rules    holds facts to read (Card, Line).
//   a box              is Earshot telling you something (Notice), or a place to type (Field).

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
  type TextStyle,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Glyph } from '@/components/glyph'
import { font, palettes, radius, space, TOUCH, type, type Palette } from '@/constants/theme'
import { formatPercent, spokenChange } from '@/lib/format'
import { changeSignal, SIGNALS, type Shape, type SignalId } from '@/lib/signals'
import { useStore } from '@/lib/store'

export function useTheme(): Palette {
  const { settings } = useStore()
  return palettes[settings.theme] ?? palettes.dark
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
              style={({ pressed }) => [styles.back, { opacity: pressed ? 0.6 : 1 }]}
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

/** A short line that explains the thing next to it. */
export function Caption({ children, style }: PropsWithChildren<{ style?: TextStyle }>) {
  const theme = useTheme()
  return <Text style={[styles.caption, { color: theme.muted }, style]}>{children}</Text>
}

/**
 * The one large figure on a screen: a balance or a price. It shrinks to stay on one line, and
 * grows less than other text with the system font size because it starts so large.
 */
export function Display({ children }: PropsWithChildren) {
  const theme = useTheme()
  return (
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.5}
      maxFontSizeMultiplier={1.3}
      style={[styles.display, { color: theme.text }, theme.name === 'contrast' ? styles.displayStrong : null]}
    >
      {children}
    </Text>
  )
}

/** An address, or part of one, in the typeface where every character keeps its own width. */
export function Mono({ children, style, selectable }: PropsWithChildren<{ style?: TextStyle; selectable?: boolean }>) {
  const theme = useTheme()
  return (
    <Text selectable={selectable} style={[styles.mono, { color: theme.text }, style]}>
      {children}
    </Text>
  )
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
  /** `primary` is the filled one; keep it to one a screen. `danger` is outlined in the stop colour. */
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
  const filled = variant === 'primary'
  const fill = filled ? theme.accent : 'transparent'
  const ink = filled ? theme.onAccent : theme.text
  const edge = filled ? theme.accent : variant === 'danger' ? theme.critical : theme.border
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
          borderColor: edge,
          borderWidth: theme.line,
          opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        },
      ]}
    >
      <View style={styles.buttonRow} importantForAccessibility="no-hide-descendants">
        {busy ? (
          <ActivityIndicator color={ink} />
        ) : shape ? (
          <Glyph shape={shape} colour={ink} on={filled ? theme.accent : theme.background} size={22} />
        ) : null}
        <View style={styles.buttonTexts}>
          <Text style={[styles.buttonLabel, { color: ink }]}>{label}</Text>
          {detail ? (
            <Text style={[styles.buttonDetail, { color: filled ? theme.onAccent : theme.muted }]}>{detail}</Text>
          ) : null}
        </View>
      </View>
    </Pressable>
  )
}

/** A small outlined button for a side action next to something larger, such as "Hear it". */
export function SmallButton({
  label,
  hint,
  onPress,
  accessibilityLabel,
  testID,
}: {
  label: string
  hint?: string
  onPress: () => void
  /** What TalkBack says, when the visible label is too short to stand alone. */
  accessibilityLabel?: string
  testID?: string
}) {
  const theme = useTheme()
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={hint}
      onPress={onPress}
      style={({ pressed }) => [
        styles.smallButton,
        { borderColor: theme.border, borderWidth: theme.line, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Text style={[styles.smallButtonText, { color: theme.text }]} importantForAccessibility="no">
        {label}
      </Text>
    </Pressable>
  )
}

/** Rows under one another, with a rule between each pair and at both ends. */
export function List({ children }: PropsWithChildren) {
  const theme = useTheme()
  return <View style={{ borderColor: theme.border, borderTopWidth: theme.line }}>{children}</View>
}

/** A row in a List that only shows something. TalkBack reads it as one stop. */
export function ListItem({ label, children }: PropsWithChildren<{ label?: string }>) {
  const theme = useTheme()
  return (
    <View
      accessible={Boolean(label)}
      accessibilityLabel={label}
      style={[styles.listItem, { borderColor: theme.border, borderBottomWidth: theme.line }]}
    >
      {children}
    </View>
  )
}

/** Two things on one line of a row, the second pushed to the far side; they stack when they do not fit. */
export function Spread({ children }: PropsWithChildren) {
  return <View style={styles.spread}>{children}</View>
}

/** A row in a List that opens another screen: a name, what is there, and a › at the end. */
export function NavRow({
  label,
  detail,
  hint,
  onPress,
  testID,
}: {
  label: string
  detail?: string
  hint?: string
  onPress: () => void
  testID?: string
}) {
  const theme = useTheme()
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={detail ? `${label}. ${detail}` : label}
      accessibilityHint={hint}
      onPress={onPress}
      style={({ pressed }) => [
        styles.navRow,
        {
          borderColor: theme.border,
          borderBottomWidth: theme.line,
          backgroundColor: pressed ? theme.surface : 'transparent',
        },
      ]}
    >
      <View style={styles.navTexts} importantForAccessibility="no-hide-descendants">
        <Text style={[styles.buttonLabel, { color: theme.text }]}>{label}</Text>
        {detail ? <Text style={[styles.buttonDetail, { color: theme.muted }]}>{detail}</Text> : null}
      </View>
      <Text style={[styles.chevron, { color: theme.muted }]} importantForAccessibility="no">
        ›
      </Text>
    </Pressable>
  )
}

/**
 * Facts to read, set between two rules. TalkBack reads the block as one stop, with `label` as
 * what it says.
 */
export function Card({ label, children, role }: PropsWithChildren<{ label?: string; role?: AccessibilityRole }>) {
  const theme = useTheme()
  return (
    <View
      accessible={Boolean(label)}
      accessibilityLabel={label}
      accessibilityRole={role}
      style={[styles.card, { borderColor: theme.border, borderTopWidth: theme.line, borderBottomWidth: theme.line }]}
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
export function Field({ label, hint, style, ...props }: TextInputProps & { label: string; hint?: string }) {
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
        style={[
          styles.input,
          { color: theme.text, borderColor: theme.border, borderWidth: theme.line, backgroundColor: theme.surface },
          style,
        ]}
        {...props}
      />
    </View>
  )
}

/** The tick in a selected choice: selection is a shape as well as a fill. */
function Tick({ colour }: { colour: string }) {
  return (
    <View style={styles.tickBox} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.tick, { borderColor: colour }]} />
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
              {
                borderWidth: theme.line,
                borderColor: selected ? theme.accent : theme.border,
                backgroundColor: selected ? theme.accent : 'transparent',
              },
            ]}
          >
            {selected ? <Tick colour={theme.onAccent} /> : null}
            <Text
              style={[styles.choiceText, { color: selected ? theme.onAccent : theme.text }]}
              importantForAccessibility="no"
            >
              {option.label}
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
    <View style={[styles.said, { borderLeftColor: theme.text }]}>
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
 * address before". TalkBack reads the word and the sentence as one stop. A check or a stop is
 * outlined in its own colour; everything else keeps the quiet outline.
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
  const urgent = signal === 'critical' || signal === 'caution'
  return (
    <View
      accessible
      accessibilityRole={urgent ? 'alert' : 'text'}
      accessibilityLabel={label ?? (text ? `${word}: ${text}` : word)}
      style={[
        styles.notice,
        {
          backgroundColor: theme.surface,
          borderColor: urgent ? theme[SIGNALS[signal].colour] : theme.border,
          borderWidth: urgent ? Math.max(theme.line, 1.5) : theme.line,
        },
      ]}
    >
      <View style={styles.noticeHead}>
        <Mark signal={signal} size={24} />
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
      <Mark signal={signal} size={large ? 20 : 16} on={theme.background} />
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
      <Text style={[styles.linkText, { color: theme.muted }]}>{text}</Text>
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
  content: { paddingHorizontal: 22, paddingTop: space.sm, paddingBottom: 56, gap: space.md },
  header: { gap: space.xs, marginBottom: space.sm },
  back: { alignSelf: 'flex-start', minHeight: 48, minWidth: 72, justifyContent: 'center' },
  backText: { fontFamily: font.medium, fontSize: type.small, includeFontPadding: false },
  title: { fontFamily: font.semibold, fontSize: type.title, lineHeight: type.title * 1.18, letterSpacing: -0.4 },
  heading: { fontFamily: font.semibold, fontSize: type.heading, lineHeight: type.heading * 1.25, marginTop: space.md },
  body: { fontFamily: font.regular, fontSize: type.body, lineHeight: type.body * 1.4 },
  caption: { fontFamily: font.regular, fontSize: type.small, lineHeight: type.small * 1.35 },
  display: {
    fontFamily: font.light,
    fontSize: type.display,
    lineHeight: type.display * 1.1,
    letterSpacing: -1.5,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  // Maximum contrast trades the light figures for sturdier ones.
  displayStrong: { fontFamily: font.medium, letterSpacing: -1 },
  mono: { fontFamily: font.mono, fontSize: type.body, lineHeight: type.body * 1.55, letterSpacing: 0.5 },
  button: {
    minHeight: TOUCH,
    flexGrow: 1,
    borderRadius: radius.control,
    paddingHorizontal: 24,
    paddingVertical: 12,
    justifyContent: 'center',
  },
  buttonRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  buttonTexts: { flex: 1, gap: 2 },
  buttonLabel: {
    fontFamily: font.semibold,
    fontSize: type.button,
    lineHeight: type.button * 1.3,
    includeFontPadding: false,
  },
  buttonDetail: {
    fontFamily: font.regular,
    fontSize: type.small,
    lineHeight: type.small * 1.35,
    includeFontPadding: false,
  },
  smallButton: {
    minHeight: 48,
    minWidth: 72,
    borderRadius: 24,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallButtonText: { fontFamily: font.medium, fontSize: type.small, includeFontPadding: false },
  listItem: { paddingVertical: 14, gap: 4 },
  spread: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 16,
    rowGap: 2,
  },
  navRow: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  navTexts: { flex: 1, gap: 2 },
  chevron: { fontFamily: font.regular, fontSize: 28, lineHeight: 32 },
  card: { paddingVertical: 18, gap: 14 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  half: { flexGrow: 1, flexBasis: 140 },
  field: { gap: space.sm },
  fieldLabel: { fontFamily: font.medium, fontSize: type.small },
  input: {
    minHeight: TOUCH,
    borderRadius: radius.box,
    paddingHorizontal: 18,
    fontFamily: font.regular,
    fontSize: type.body,
  },
  tickBox: { width: 16, height: 18, alignItems: 'center', justifyContent: 'center' },
  tick: {
    width: 7,
    height: 13,
    borderRightWidth: 2.5,
    borderBottomWidth: 2.5,
    marginTop: -3,
    transform: [{ rotate: '45deg' }],
  },
  choice: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  choiceItem: {
    minHeight: 52,
    minWidth: 96,
    borderRadius: radius.control,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    flexGrow: 1,
  },
  choiceText: {
    fontFamily: font.medium,
    fontSize: type.small + 1,
    textAlign: 'center',
    flexShrink: 1,
    includeFontPadding: false,
  },
  choiceCaption: { fontFamily: font.medium, fontSize: type.small, width: '100%', marginBottom: -2 },
  said: { borderLeftWidth: 2, paddingLeft: 16, paddingVertical: 2, gap: 14 },
  notice: { borderRadius: radius.box, padding: 18, gap: 8 },
  noticeHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  noticeTitle: { fontFamily: font.semibold, fontSize: type.button, flexShrink: 1 },
  noticeText: { fontFamily: font.regular, fontSize: type.body, lineHeight: type.body * 1.4 },
  delta: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  deltaText: { fontFamily: font.medium, fontSize: type.small, flexShrink: 1 },
  deltaLarge: { fontFamily: font.medium, fontSize: 22, flexShrink: 1 },
  line: { gap: 2 },
  lineLabel: { fontFamily: font.regular, fontSize: type.small },
  lineValue: { fontFamily: font.medium, fontSize: type.body, lineHeight: type.body * 1.35 },
  attribution: { marginTop: space.md },
  link: { minHeight: 48, justifyContent: 'center' },
  linkText: { fontFamily: font.regular, fontSize: 16, textDecorationLine: 'underline' },
})
