// Two palettes. High contrast (the default) is white and yellow on black: every text and
// control pair passes WCAG AAA (7:1). Standard is a light palette that passes AA at least.
// Sizes are generous and all text scales with the system font size.

export interface Palette {
  background: string
  surface: string
  border: string
  text: string
  muted: string
  accent: string
  onAccent: string
  danger: string
  onDanger: string
  ok: string
}

export const palettes: Record<'contrast' | 'standard', Palette> = {
  contrast: {
    background: '#000000',
    surface: '#121417',
    border: '#FFFFFF',
    text: '#FFFFFF',
    muted: '#E8E8E8',
    accent: '#FFD60A',
    onAccent: '#000000',
    danger: '#FF8A80',
    onDanger: '#000000',
    ok: '#8CF5A8',
  },
  standard: {
    background: '#F4F5F7',
    surface: '#FFFFFF',
    border: '#1F2937',
    text: '#0B0F19',
    muted: '#374151',
    accent: '#0B57D0',
    onAccent: '#FFFFFF',
    danger: '#B3261E',
    onDanger: '#FFFFFF',
    ok: '#1B6B30',
  },
}

export const type = {
  body: 20,
  small: 17,
  heading: 26,
  title: 32,
  button: 21,
}

/** Minimum touch target height, above Android's 48dp guideline. */
export const TOUCH = 64
