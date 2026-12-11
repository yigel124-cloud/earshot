import { describe, expect, it } from 'vitest'
import { contrast, difference, differenceFor, luminance, oklab, parseHex, simulate, toHex } from '@/lib/colour'

describe('hex and luminance', () => {
  it('parses and writes hex', () => {
    expect(parseHex('#fff')).toEqual([1, 1, 1])
    expect(toHex(parseHex('#0b57d0'))).toBe('#0B57D0')
    expect(() => parseHex('blue')).toThrow('Not a hex colour')
  })

  it('computes WCAG luminance and contrast', () => {
    expect(luminance('#FFFFFF')).toBeCloseTo(1)
    expect(luminance('#000000')).toBe(0)
    expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21)
    expect(contrast('#FFFFFF', '#000000')).toBeCloseTo(21)
    // The usual reference pair: #767676 on white is the lightest grey that passes AA.
    expect(contrast('#767676', '#FFFFFF')).toBeCloseTo(4.54, 2)
    expect(contrast('#FFD60A', '#000000')).toBeCloseTo(14.87, 1)
  })
})

describe('simulate', () => {
  it('leaves typical vision, greys, black and white alone', () => {
    expect(simulate('#0b57d0', 'typical')).toBe('#0B57D0')
    for (const vision of ['protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia'] as const) {
      expect(simulate('#FFFFFF', vision)).toBe('#FFFFFF')
      expect(simulate('#000000', vision)).toBe('#000000')
      expect(simulate('#808080', vision)).toBe('#808080')
    }
  })

  it('applies the Machado 2009 matrices to linear RGB', () => {
    // Pure red keeps 15.2% of its linear red and gains 11.5% green under protanopia.
    expect(simulate('#FF0000', 'protanopia')).toBe('#6D5F00')
    expect(simulate('#00FF00', 'deuteranopia')).toBe('#EFD63A')
    expect(simulate('#0000FF', 'tritanopia')).toBe('#006B96')
  })

  it('makes red and green collapse for red-green colour blindness, and blue and orange stay apart', () => {
    const red = '#D32F2F'
    const green = '#2E7D32'
    expect(difference(red, green)).toBeGreaterThan(25)
    expect(differenceFor(red, green, 'deuteranopia')).toBeLessThan(10)
    expect(differenceFor(red, green, 'protanopia')).toBeLessThan(10)
    // Earshot's rise and fall.
    expect(differenceFor('#85CDFE', '#FD9E32', 'deuteranopia')).toBeGreaterThan(20)
    expect(differenceFor('#85CDFE', '#FD9E32', 'protanopia')).toBeGreaterThan(20)
  })

  it('reduces achromatopsia to luminance', () => {
    const grey = simulate('#FFD60A', 'achromatopsia')
    expect(grey.slice(1, 3)).toBe(grey.slice(3, 5))
    expect(grey.slice(3, 5)).toBe(grey.slice(5, 7))
    expect(luminance(grey)).toBeCloseTo(luminance('#FFD60A'), 2)
  })
})

describe('difference', () => {
  it('measures distance in OKLab', () => {
    expect(oklab('#FFFFFF')[0]).toBeCloseTo(1, 3)
    expect(oklab('#000000')[0]).toBe(0)
    expect(difference('#000000', '#FFFFFF')).toBeCloseTo(100, 1)
    expect(difference('#123456', '#123456')).toBe(0)
    expect(difference('#808080', '#828282')).toBeLessThan(2)
  })
})
