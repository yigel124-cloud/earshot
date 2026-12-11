// Colour audit of all three palettes, for people who see colour differently or not at all.
//
// For typical vision and for simulated protanopia, deuteranopia, tritanopia and achromatopsia
// (lib/colour.ts) it checks that:
//
//   - every text pair meets its WCAG contrast level (AAA, 7:1, in the two dark palettes; AA,
//     4.5:1, in the light one), so nothing becomes unreadable when a colour darkens for someone;
//   - every signal colour keeps at least that contrast against the surfaces it is drawn on;
//   - every outline and rule keeps 3:1 against what it is drawn on, the WCAG level for the
//     edges of controls, and 7:1 in the maximum-contrast palette;
//   - signal colours that can appear in the same place stay clearly apart for every kind of
//     dichromacy: at least 12 in OKLab distance, about six just-noticeable differences.
//
// Without colour at all there is nothing left to compare but light and dark, so the last check
// is about shape instead: every signal has its own (see also lib/signals.test.ts).
//
// These are simulations, not tests with colour-blind people.
// `WRITE_AUDIT=1 npx vitest run test/colour-audit.test.ts` writes docs/measurement/colour-audit.json.

import { writeFileSync } from 'node:fs'
import { afterAll, describe, expect, it } from 'vitest'
import { palettes, SIGNAL_PAIRS, type ColourName, type Palette } from '@/constants/theme'
import { contrastFor, differenceFor, VISIONS, type Vision } from '@/lib/colour'
import { SIGNAL_ORDER, SIGNALS } from '@/lib/signals'

const TEXT_PAIRS: readonly (readonly [ColourName, ColourName])[] = [
  ['text', 'background'],
  ['text', 'surface'],
  ['muted', 'background'],
  ['muted', 'surface'],
  ['onAccent', 'accent'],
  ['onCritical', 'critical'],
]
const SIGNAL_COLOURS: ColourName[] = ['accent', 'rise', 'fall', 'good', 'caution', 'critical']
const SURFACES: ColourName[] = ['background', 'surface']
const OUTLINE_PAIRS: readonly (readonly [ColourName, ColourName])[] = SURFACES.map(
  (surface) => ['border', surface] as const,
)
const DICHROMACIES: Vision[] = ['typical', 'protanopia', 'deuteranopia', 'tritanopia']
const MIN_DIFFERENCE = 12

const round = (value: number) => Math.round(value * 10) / 10

interface Row {
  pair: string
  byVision: Record<string, number>
  worst: number
}

function measure(
  palette: Palette,
  pairs: readonly (readonly [ColourName, ColourName])[],
  fn: (a: string, b: string, vision: Vision) => number,
  visions: Vision[],
): Row[] {
  return pairs.map(([a, b]) => {
    const byVision = Object.fromEntries(visions.map((vision) => [vision, round(fn(palette[a], palette[b], vision))]))
    return {
      pair: `${a} on ${b}`.replace(' on ', fn === differenceFor ? ' / ' : ' on '),
      byVision,
      worst: Math.min(...Object.values(byVision)),
    }
  })
}

const report: Record<string, unknown> = {}
const allVisions = VISIONS.map((vision) => vision.id)

describe.each(Object.values(palettes))('$name palette', (palette) => {
  const minContrast = palette.name === 'light' ? 4.5 : 7
  const minOutline = palette.name === 'contrast' ? 7 : 3
  const text = measure(palette, TEXT_PAIRS, contrastFor, allVisions)
  const signals = measure(
    palette,
    SIGNAL_COLOURS.flatMap((colour) => SURFACES.map((surface) => [colour, surface] as const)),
    contrastFor,
    allVisions,
  )
  const outlines = measure(palette, OUTLINE_PAIRS, contrastFor, allVisions)
  const pairs = measure(palette, SIGNAL_PAIRS, differenceFor, DICHROMACIES)
  const greyscale = measure(palette, SIGNAL_PAIRS, differenceFor, ['achromatopsia'])
  report[palette.name] = {
    colours: palette,
    minContrast,
    textContrast: text,
    signalContrast: signals,
    outlineContrast: { minimum: minOutline, lineWidth: palette.line, pairs: outlines },
    signalDifference: { minimum: MIN_DIFFERENCE, pairs },
    signalDifferenceWithoutColour: {
      note: 'Not a pass or fail: without colour, signals are told apart by shape and word.',
      pairs: greyscale,
    },
  }

  it(`keeps every text pair at ${minContrast}:1 or better for every kind of colour vision`, () => {
    expect(text.filter((row) => row.worst < minContrast)).toEqual([])
  })

  it(`keeps every signal colour at ${minContrast}:1 or better against the surfaces it is drawn on`, () => {
    expect(signals.filter((row) => row.worst < minContrast)).toEqual([])
  })

  it(`keeps every outline and rule at ${minOutline}:1 or better against what it is drawn on`, () => {
    expect(outlines.filter((row) => row.worst < minOutline)).toEqual([])
  })

  it('keeps signal colours that share a place apart for typical vision and every dichromacy', () => {
    expect(pairs.filter((row) => row.worst < MIN_DIFFERENCE)).toEqual([])
  })

  it('never pairs red with green for rising and falling', () => {
    const hue = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
      return { r, g, b }
    }
    const rise = hue(palette.rise)
    const fall = hue(palette.fall)
    // Rising is a blue (blue is its strongest channel); falling is an orange (red over green over blue).
    expect(rise.b).toBeGreaterThan(rise.r)
    expect(fall.r).toBeGreaterThan(fall.g)
    expect(fall.g).toBeGreaterThan(fall.b)
  })
})

describe('why not red and green', () => {
  it('shows a common red and green pair collapsing where blue and orange hold', () => {
    // A typical "down" red and "up" green, as used on many price charts.
    const usual = { fall: '#D32F2F', rise: '#2E7D32' }
    const row = (rise: string, fall: string) =>
      Object.fromEntries(DICHROMACIES.map((vision) => [vision, round(differenceFor(rise, fall, vision))]))
    const redGreen = row(usual.rise, usual.fall)
    const blueOrange = row(palettes.dark.rise, palettes.dark.fall)
    report.redGreenComparison = {
      note: 'OKLab distance between the rising and the falling colour. Red and green lose most of theirs for protanopia and deuteranopia; blue and orange keep it.',
      redAndGreen: { colours: usual, difference: redGreen },
      earshotDark: { colours: { rise: palettes.dark.rise, fall: palettes.dark.fall }, difference: blueOrange },
    }
    expect(redGreen.deuteranopia).toBeLessThan(redGreen.typical / 3)
    expect(redGreen.protanopia).toBeLessThan(redGreen.typical / 3)
    expect(blueOrange.deuteranopia).toBeGreaterThan(blueOrange.typical * 0.85)
    expect(blueOrange.protanopia).toBeGreaterThan(blueOrange.typical * 0.85)
  })
})

describe('without colour', () => {
  it('still tells every signal apart, by shape and by word', () => {
    const signals = SIGNAL_ORDER.map((id) => SIGNALS[id])
    expect(new Set(signals.map((signal) => signal.shape)).size).toBe(signals.length)
    expect(new Set(signals.map((signal) => signal.word)).size).toBe(signals.length)
    report.shapes = Object.fromEntries(signals.map((signal) => [signal.id, { shape: signal.shape, word: signal.word }]))
  })
})

afterAll(() => {
  if (process.env.WRITE_AUDIT) {
    writeFileSync(
      'docs/measurement/colour-audit.json',
      `${JSON.stringify(
        {
          generatedBy: 'test/colour-audit.test.ts',
          method:
            'WCAG 2 contrast ratio and OKLab distance (x100), for typical vision and for protanopia, deuteranopia and tritanopia simulated with Machado, Oliveira and Fernandes (2009) at full severity in linear RGB; achromatopsia as luminance. A simulation, not a test with people.',
          visions: allVisions,
          ...report,
        },
        null,
        2,
      )}\n`,
    )
  }
})
