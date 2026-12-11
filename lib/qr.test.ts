import jsQR from 'jsqr'
import { describe, expect, it } from 'vitest'
import { capacity, encodeQr, qrRuns } from '@/lib/qr'

const DANA = '8tGaEo4DvWhmtWzDEgbWX673tgR6M3hW7xa2qHxG5R2z'

/** Draws the matrix as an image (with a quiet zone) and reads it back with an independent decoder. */
function decode(matrix: boolean[][], scale = 4, quiet = 4): string | null {
  const size = (matrix.length + quiet * 2) * scale
  const pixels = new Uint8ClampedArray(size * size * 4).fill(255)
  matrix.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (!dark) return
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const at = (((y + quiet) * scale + dy) * size + (x + quiet) * scale + dx) * 4
          pixels[at] = pixels[at + 1] = pixels[at + 2] = 0
        }
      }
    }),
  )
  return jsQR(pixels, size, size)?.data ?? null
}

describe('encodeQr', () => {
  it('writes a Solana address that an independent reader decodes', () => {
    const matrix = encodeQr(DANA)
    // 44 bytes need version 4: 33 modules a side.
    expect(matrix.length).toBe(33)
    expect(matrix.every((row) => row.length === 33)).toBe(true)
    expect(decode(matrix)).toBe(DANA)
  })

  it('round-trips every size it supports, including the block layouts that interleave', () => {
    const seen = new Set<number>()
    for (const length of [1, 14, 15, 26, 42, 43, 62, 84, 106, 122, 152, 180, 213]) {
      const text = Array.from(
        { length },
        (_, i) => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz123456789'[(i * 7) % 57],
      ).join('')
      const matrix = encodeQr(text)
      seen.add(matrix.length)
      expect(decode(matrix), `length ${length}`).toBe(text)
    }
    // Versions 1 to 10.
    expect([...seen].sort((a, b) => a - b)).toEqual([21, 25, 29, 33, 37, 41, 45, 49, 53, 57])
  })

  it('carries a Solana Pay request with punctuation and non-ASCII text', () => {
    const request = `solana:${DANA}?amount=0.25&label=Caf%C3%A9&message=Gracias ☕`
    expect(decode(encodeQr(request))).toBe(request)
  })

  it('knows how much each version holds and refuses more than the largest', () => {
    expect(capacity(1)).toBe(14)
    expect(capacity(4)).toBe(62)
    expect(capacity(10)).toBe(213)
    expect(() => encodeQr('x'.repeat(214))).toThrow('Too much text')
  })
})

describe('qrRuns', () => {
  it('describes each row as runs that add up to the row', () => {
    const matrix = encodeQr(DANA)
    const runs = qrRuns(matrix)
    expect(runs).toHaveLength(33)
    for (const row of runs) expect(row.reduce((sum, run) => sum + run.length, 0)).toBe(33)
    // The top row starts with the seven dark modules of a finder pattern.
    expect(runs[0][0]).toEqual({ dark: true, length: 7 })
  })
})
