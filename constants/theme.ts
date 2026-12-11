// Two palettes, and the same rules for both.
//
// Dark (the default) is white and yellow on black: every text and control pair passes WCAG AAA
// (7:1). Light passes AA (4.5:1) at least. Sizes are generous and all text scales with the
// system font size.
//
// Colour is never the only carrier of meaning. Every signal (a price rising, a send that is
// blocked, a payment arriving) also has its own shape and its own word; see lib/signals.ts.
// The signal colours are still chosen for people who do see colour but not all of it: rising
// is blue and falling is orange, never green and red, and the colours that can stand in for one
// another stay apart under simulated protanopia, deuteranopia and tritanopia.
// test/colour-audit.test.ts checks all of this for both palettes.

export type ThemeName = 'dark' | 'light'

export interface Palette {
  name: ThemeName
  background: string
  surface: string
  border: string
  text: string
  muted: string
  /** The main action and the selected choice. */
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
    surface: '#14171A',
    border: '#FFFFFF',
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
    border: '#1F2937',
    text: '#0B0F19',
    muted: '#374151',
    accent: '#0B57D0',
    onAccent: '#FFFFFF',
    rise: '#0B57D0',
    fall: '#A14F0C',
    good: '#0B57D0',
    caution: '#876100',
    critical: '#7A0C36',
    onCritical: '#FFFFFF',
  },
}

/** Pairs of signal colours that can appear in the same place, so must not be mistaken. */
export const SIGNAL_PAIRS: readonly (readonly [keyof Palette, keyof Palette])[] = [
  ['rise', 'fall'],
  ['good', 'caution'],
  ['good', 'critical'],
  ['caution', 'critical'],
]

export const type = {
  body: 20,
  small: 17,
  heading: 26,
  title: 32,
  button: 21,
}

/** Minimum touch target height, above Android's 48dp guideline. */
export const TOUCH = 64
