// Earshot's building blocks. Every control has a role, a label and, where the result is not
// obvious, a hint. Decorative pieces are hidden from TalkBack. Nothing relies on colour alone:
// state is always in the words too.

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
import { palettes, TOUCH, type, type Palette } from '@/constants/theme'
import { useStore } from '@/lib/store'

export function useTheme(): Palette {
  const { settings } = useStore()
  return settings.highContrast ? palettes.contrast : palettes.standard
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
  testID?: string
}) {
  const theme = useTheme()
  const fill = variant === 'primary' ? theme.accent : variant === 'danger' ? theme.danger : theme.surface
  const ink = variant === 'primary' ? theme.onAccent : variant === 'danger' ? theme.onDanger : theme.text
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
        {busy ? <ActivityIndicator color={ink} /> : null}
        <View style={styles.buttonTexts}>
          <Text style={[styles.buttonLabel, { color: ink }]}>{label}</Text>
          {detail ? <Text style={[styles.buttonDetail, { color: ink }]}>{detail}</Text> : null}
        </View>
      </View>
    </Pressable>
  )
}

/** A block read by TalkBack as one stop, with `label` as what it says. */
export function Card({
  label,
  children,
  role,
}: PropsWithChildren<{ label?: string; role?: AccessibilityRole }>) {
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
}: {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}) {
  const theme = useTheme()
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.choice}>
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
  said: { borderWidth: 3, borderRadius: 16, padding: 16, gap: 12 },
  attribution: { gap: 4, marginTop: 12 },
  link: { minHeight: 48, justifyContent: 'center' },
  linkText: { fontSize: type.small, textDecorationLine: 'underline', fontWeight: '600' },
})
