// Colour maths behind Earshot's palettes: WCAG contrast, simulated colour-vision deficiency,
// and a perceptual distance. The app uses it to show how its signals look to people with
// different colour vision (app/signals.tsx); test/colour-audit.test.ts uses it to check every
// palette.
//
// Simulation follows Machado, Oliveira and Fernandes, "A physiologically-based model for
// simulation of color vision deficiency" (IEEE TVCG 2009), at full severity, applied to
// linear RGB. A simulation estimates what a dichromat sees; it is not a test with people.

export type Rgb = readonly [number, number, number]

export type Vision = 'typical' | 'protanopia' | 'deuteranopia' | 'tritanopia' | 'achromatopsia'

export const VISIONS: { id: Vision; label: string; note: string }[] = [
  { id: 'typical', label: 'Typical', note: 'Typical colour vision' },
  { id: 'protanopia', label: 'Protan', note: 'No working red cones: red and green look alike, reds look dark' },
  { id: 'deuteranopia', label: 'Deutan', note: 'No working green cones: red and green look alike' },
  { id: 'tritanopia', label: 'Tritan', note: 'No working blue cones: blue and green, yellow and pink look alike' },
  { id: 'achromatopsia', label: 'No colour', note: 'No colour at all: only light and dark' },
]

type Matrix = readonly [Rgb, Rgb, Rgb]

/** Machado et al. 2009, severity 1.0. Rows are the output R, G and B. */
const DICHROMACY: Record<'protanopia' | 'deuteranopia' | 'tritanopia', Matrix> = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
}

/** "#RRGGBB" or "#RGB" to gamma-encoded sRGB in 0..1. */
export function parseHex(hex: string): Rgb {
  const text = hex.trim().replace(/^#/, '')
  const full = text.length === 3 ? [...text].map((c) => c + c).join('') : text
  if (!/^[0-9a-fA-F]{6}$/.test(full)) throw new Error(`Not a hex colour: ${hex}`)
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255) as unknown as Rgb
}

export function toHex(rgb: Rgb): string {
  const part = (value: number) =>
    Math.round(Math.min(1, Math.max(0, value)) * 255)
      .toString(16)
      .padStart(2, '0')
  return `#${part(rgb[0])}${part(rgb[1])}${part(rgb[2])}`.toUpperCase()
}

export function srgbToLinear(value: number): number {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

export function linearToSrgb(value: number): number {
  const v = Math.min(1, Math.max(0, value))
  return v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055
}

function linear(hex: string): Rgb {
  const [r, g, b] = parseHex(hex)
  return [srgbToLinear(r), srgbToLinear(g), srgbToLinear(b)]
}

/** WCAG 2 relative luminance, 0 (black) to 1 (white). */
export function luminance(hex: string): number {
  const [r, g, b] = linear(hex)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG 2 contrast ratio, 1 to 21. Text needs 4.5 (AA) or 7 (AAA); shapes and borders need 3. */
export function contrast(a: string, b: string): number {
  const la = luminance(a)
  const lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/** The colour as someone with this colour vision would see it. */
export function simulate(hex: string, vision: Vision): string {
  if (vision === 'typical') return toHex(parseHex(hex))
  const rgb = linear(hex)
  if (vision === 'achromatopsia') {
    const grey = linearToSrgb(0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2])
    return toHex([grey, grey, grey])
  }
  const m = DICHROMACY[vision]
  const out = m.map((row) => linearToSrgb(row[0] * rgb[0] + row[1] * rgb[1] + row[2] * rgb[2]))
  return toHex(out as unknown as Rgb)
}

/** OKLab coordinates (Ottosson 2020): L in 0..1, a and b around ±0.4. */
export function oklab(hex: string): Rgb {
  const [r, g, b] = linear(hex)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

/**
 * How different two colours look: Euclidean distance in OKLab, times 100. About 2 is a
 * just-noticeable difference; black to white is 100.
 */
export function difference(a: string, b: string): number {
  const [l1, a1, b1] = oklab(a)
  const [l2, a2, b2] = oklab(b)
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2) * 100
}

/** `difference` as seen with the given colour vision. */
export function differenceFor(a: string, b: string, vision: Vision): number {
  return difference(simulate(a, vision), simulate(b, vision))
}

/** `contrast` as seen with the given colour vision. */
export function contrastFor(a: string, b: string, vision: Vision): number {
  return contrast(simulate(a, vision), simulate(b, vision))
}
