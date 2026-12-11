// How Earshot looks: black, bone and ash, with colour kept for signals.
//
// The interface itself has no hue. The only colours on a screen are the ones that mean
// something: blue for up, done and received, orange for down, yellow for a check, rose for a
// stop. Every one of those also has its own shape and its own word (lib/signals.ts), so colour
// is never the only carrier, and the signal colours are chosen to stay apart under simulated
// protanopia, deuteranopia and tritanopia.
//
// Three palettes share one layout:
//   dark      the default. Bone on black, with thin ash outlines.
//   contrast  white and yellow on black, with heavy white outlines, for people who need every
//             edge at full strength.
//   light     ink on paper.
//
// test/colour-audit.test.ts measures all three: text and signals at WCAG AAA (7:1) in the two
// dark palettes and AA (4.5:1) in the light one, and every outline at 3:1 or better.
//
// Type is Atkinson Hyperlegible Next, developed by the Braille Institute with Applied Design
// Works for readers with low vision, and its Mono for addresses, where every character has to be
// told from its neighbour. Sizes are generous and all text scales with the system font size.

export type ThemeName = 'dark' | 'contrast' | 'light'

export interface Palette {
  name: ThemeName
  background: string
  /** Fields and notices: the only boxes on a screen. */
  surface: string
  /** Outlines and rules. */
  border: string
  /** Thickness of outlines and rules, in dp. */
  line: number
  text: string
  muted: string
  /** The one filled control on a screen, and the selected choice. */
  accent: string
  onAccent: string
  /** A price going up. */
  rise: string
  /** A price going down. */
  fall: string
  /** Done, confirmed, received, nothing found. */
  good: string
  /** Something to check before going on. */
  caution: string
  /** Stopped, failed, or a destructive action. */
  critical: string
  onCritical: string
}

export const palettes: Record<ThemeName, Palette> = {
  dark: {
    name: 'dark',
    background: '#000000',
    surface: '#131518',
    border: '#6F6D68',
    line: 1,
    text: '#F1EFEA',
    muted: '#B4B1AA',
    accent: '#F1EFEA',
    onAccent: '#000000',
    rise: '#85CDFE',
    fall: '#FD9E32',
    good: '#85CDFE',
    caution: '#FFD60A',
    critical: '#FF939E',
    onCritical: '#000000',
  },
  contrast: {
    name: 'contrast',
    background: '#000000',
    surface: '#14171A',
    border: '#FFFFFF',
    line: 2,
    text: '#FFFFFF',
    muted: '#E3E6EA',
    accent: '#FFD60A',
    onAccent: '#000000',
    rise: '#85CDFE',
    fall: '#FD9E32',
    good: '#85CDFE',
    caution: '#FFD60A',
    critical: '#FF939E',
    onCritical: '#000000',
  },
  light: {
    name: 'light',
    background: '#F5F6F8',
    surface: '#FFFFFF',
    border: '#767C86',
    line: 1,
    text: '#0B0F19',
    muted: '#374151',
    accent: '#0B0F19',
    onAccent: '#FFFFFF',
    rise: '#0B57D0',
    fall: '#A14F0C',
    good: '#0B57D0',
    caution: '#876100',
    critical: '#7A0C36',
    onCritical: '#FFFFFF',
  },
}

/** The order the palettes are offered in, with the names people see. */
export const THEME_OPTIONS: { value: ThemeName; label: string }[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'contrast', label: 'Maximum contrast' },
  { value: 'light', label: 'Light' },
]

/** The entries of a palette that are colours. */
export type ColourName = Exclude<keyof Palette, 'name' | 'line'>

/** Pairs of signal colours that can appear in the same place, so must not be mistaken. */
export const SIGNAL_PAIRS: readonly (readonly [ColourName, ColourName])[] = [
  ['rise', 'fall'],
  ['good', 'caution'],
  ['good', 'critical'],
  ['caution', 'critical'],
]

/**
 * The typefaces, one name per weight. They are embedded in the Android build by the expo-font
 * plugin (app.json), where a font is known by its file name. No style sets `fontWeight` next to
 * one of these: Android would thicken the drawn weight a second time.
 */
export const font = {
  light: 'AtkinsonHyperlegibleNext-Light',
  regular: 'AtkinsonHyperlegibleNext-Regular',
  medium: 'AtkinsonHyperlegibleNext-Medium',
  semibold: 'AtkinsonHyperlegibleNext-SemiBold',
  /** Addresses only. */
  mono: 'AtkinsonHyperlegibleMono-Medium',
}

export const type = {
  small: 17,
  body: 20,
  button: 20,
  heading: 24,
  title: 34,
  /** The one large figure on a screen: a balance or a price. */
  display: 56,
}

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 40 }

export const radius = {
  /** Buttons and choices. A one-line button comes out as a pill. */
  control: 30,
  /** Fields and notices. */
  box: 16,
}

/** Minimum touch target height, above Android's 48dp guideline. */
export const TOUCH = 60
