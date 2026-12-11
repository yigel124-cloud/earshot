// A small QR code encoder, so Earshot can show an address for someone else to scan without
// a native image library. Byte mode, error correction level M, versions 1 to 10 (up to 213
// bytes), which is plenty for a Solana address or a Solana Pay request.
//
// lib/qr.test.ts decodes what this writes with an independent reader.

export type QrMatrix = boolean[][]

/** Level M: error-correction codewords per block, then [blocks, data codewords per block] groups. */
const BLOCKS: Record<number, { ec: number; groups: [number, number][] }> = {
  1: { ec: 10, groups: [[1, 16]] },
  2: { ec: 16, groups: [[1, 28]] },
  3: { ec: 26, groups: [[1, 44]] },
  4: { ec: 18, groups: [[2, 32]] },
  5: { ec: 24, groups: [[2, 43]] },
  6: { ec: 16, groups: [[4, 27]] },
  7: { ec: 18, groups: [[4, 31]] },
  8: {
    ec: 22,
    groups: [
      [2, 38],
      [2, 39],
    ],
  },
  9: {
    ec: 22,
    groups: [
      [3, 36],
      [2, 37],
    ],
  },
  10: {
    ec: 26,
    groups: [
      [4, 43],
      [1, 44],
    ],
  },
}

const ALIGNMENT: Record<number, number[]> = {
  1: [],
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
  8: [6, 24, 42],
  9: [6, 26, 46],
  10: [6, 28, 50],
}

const MAX_VERSION = 10

function dataCodewords(version: number): number {
  return BLOCKS[version].groups.reduce((sum, [count, size]) => sum + count * size, 0)
}

/** How many bytes of text a version can hold. */
export function capacity(version: number): number {
  const headerBits = 4 + (version < 10 ? 8 : 16)
  return Math.floor((dataCodewords(version) * 8 - headerBits) / 8)
}

function utf8(text: string): number[] {
  const bytes: number[] = []
  for (const char of text) {
    const code = char.codePointAt(0) as number
    if (code < 0x80) bytes.push(code)
    else if (code < 0x800) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f))
    else if (code < 0x10000) bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f))
    else {
      bytes.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 0x3f), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f))
    }
  }
  return bytes
}

// Arithmetic in GF(256) with the QR polynomial x^8 + x^4 + x^3 + x^2 + 1.
const EXP = new Uint8Array(512)
const LOG = new Uint8Array(256)
{
  let x = 1
  for (let i = 0; i < 255; i++) {
    EXP[i] = x
    LOG[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]
}

function multiply(a: number, b: number): number {
  return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]
}

/** Reed-Solomon remainder of `data` for `degree` error-correction codewords. */
function errorCorrection(data: number[], degree: number): number[] {
  // Generator polynomial (x - a^0)(x - a^1)...(x - a^(degree-1)), highest power dropped.
  const generator = new Array<number>(degree).fill(0)
  generator[degree - 1] = 1
  let root = 1
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      generator[j] = multiply(generator[j], root)
      if (j + 1 < degree) generator[j] ^= generator[j + 1]
    }
    root = multiply(root, 2)
  }
  const remainder = new Array<number>(degree).fill(0)
  for (const byte of data) {
    const factor = byte ^ (remainder.shift() as number)
    remainder.push(0)
    for (let i = 0; i < degree; i++) remainder[i] ^= multiply(generator[i], factor)
  }
  return remainder
}

/** The final codeword sequence: data and error correction, interleaved across blocks. */
function codewords(bytes: number[], version: number): number[] {
  const total = dataCodewords(version)
  const bits: number[] = []
  const push = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1)
  }
  push(0b0100, 4)
  push(bytes.length, version < 10 ? 8 : 16)
  for (const byte of bytes) push(byte, 8)
  push(0, Math.min(4, total * 8 - bits.length))
  while (bits.length % 8) bits.push(0)
  const data: number[] = []
  for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((byte, bit) => (byte << 1) | bit, 0))
  for (let pad = 0xec; data.length < total; pad ^= 0xec ^ 0x11) data.push(pad)

  const { ec, groups } = BLOCKS[version]
  const dataBlocks: number[][] = []
  let offset = 0
  for (const [count, size] of groups) {
    for (let i = 0; i < count; i++) {
      dataBlocks.push(data.slice(offset, offset + size))
      offset += size
    }
  }
  const ecBlocks = dataBlocks.map((block) => errorCorrection(block, ec))
  const out: number[] = []
  const longest = Math.max(...dataBlocks.map((block) => block.length))
  for (let i = 0; i < longest; i++) for (const block of dataBlocks) if (i < block.length) out.push(block[i])
  for (let i = 0; i < ec; i++) for (const block of ecBlocks) out.push(block[i])
  return out
}

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
]

interface Grid {
  size: number
  /** modules[y][x]; true is dark. */
  modules: boolean[][]
  /** True where a module belongs to a fixed pattern and takes no data. */
  fixed: boolean[][]
}

function blank(version: number): Grid {
  const size = version * 4 + 17
  const grid: Grid = {
    size,
    modules: Array.from({ length: size }, () => new Array<boolean>(size).fill(false)),
    fixed: Array.from({ length: size }, () => new Array<boolean>(size).fill(false)),
  }
  const set = (x: number, y: number, dark: boolean) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return
    grid.modules[y][x] = dark
    grid.fixed[y][x] = true
  }

  // Timing patterns.
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0)
    set(i, 6, i % 2 === 0)
  }
  // Finder patterns with their separators.
  for (const [cx, cy] of [
    [3, 3],
    [size - 4, 3],
    [3, size - 4],
  ]) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const distance = Math.max(Math.abs(dx), Math.abs(dy))
        set(cx + dx, cy + dy, distance !== 2 && distance !== 4)
      }
    }
  }
  // Alignment patterns, except where a finder pattern already is.
  const centres = ALIGNMENT[version]
  centres.forEach((cy, i) => {
    centres.forEach((cx, j) => {
      const last = centres.length - 1
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
      }
    })
  })
  // Reserve the format areas (filled in per mask) and write the version, when there is one.
  for (let i = 0; i < 9; i++) {
    if (!grid.fixed[8][i]) set(i, 8, false)
    if (!grid.fixed[i][8]) set(8, i, false)
  }
  for (let i = 0; i < 8; i++) {
    set(size - 1 - i, 8, false)
    set(8, size - 1 - i, false)
  }
  set(8, size - 8, true)
  if (version >= 7) {
    let remainder = version
    for (let i = 0; i < 12; i++) remainder = (remainder << 1) ^ ((remainder >>> 11) * 0x1f25)
    const bits = (version << 12) | remainder
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >>> i) & 1) === 1
      const a = size - 11 + (i % 3)
      const b = Math.floor(i / 3)
      set(a, b, dark)
      set(b, a, dark)
    }
  }
  return grid
}

function placeData(grid: Grid, data: number[]) {
  const { size } = grid
  let bit = 0
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let step = 0; step < size; step++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j
        const upward = ((right + 1) & 2) === 0
        const y = upward ? size - 1 - step : step
        if (!grid.fixed[y][x] && bit < data.length * 8) {
          grid.modules[y][x] = ((data[bit >>> 3] >>> (7 - (bit & 7))) & 1) === 1
          bit++
        }
      }
    }
  }
}

function writeFormat(grid: Grid, mask: number) {
  const { size, modules } = grid
  // Level M is 00, followed by the mask number, then ten error-correction bits.
  const data = mask
  let remainder = data
  for (let i = 0; i < 10; i++) remainder = (remainder << 1) ^ ((remainder >>> 9) * 0x537)
  const bits = ((data << 10) | remainder) ^ 0x5412
  const bitAt = (i: number) => ((bits >>> i) & 1) === 1
  for (let i = 0; i <= 5; i++) modules[i][8] = bitAt(i)
  modules[7][8] = bitAt(6)
  modules[8][8] = bitAt(7)
  modules[8][7] = bitAt(8)
  for (let i = 9; i < 15; i++) modules[8][14 - i] = bitAt(i)
  for (let i = 0; i < 8; i++) modules[8][size - 1 - i] = bitAt(i)
  for (let i = 8; i < 15; i++) modules[size - 15 + i][8] = bitAt(i)
  modules[size - 8][8] = true
}

function applyMask(grid: Grid, mask: number) {
  for (let y = 0; y < grid.size; y++) {
    for (let x = 0; x < grid.size; x++) {
      if (!grid.fixed[y][x] && MASKS[mask](x, y)) grid.modules[y][x] = !grid.modules[y][x]
    }
  }
}

/** The standard's four penalty rules; the mask with the lowest total scans most reliably. */
function penalty(grid: Grid): number {
  const { size, modules } = grid
  let score = 0
  const line = (cells: boolean[]) => {
    // Rule 1: runs of five or more of one colour.
    let run = 1
    for (let i = 1; i <= cells.length; i++) {
      if (i < cells.length && cells[i] === cells[i - 1]) run++
      else {
        if (run >= 5) score += run - 2
        run = 1
      }
    }
    // Rule 3: a finder-like 1:1:3:1:1 pattern with four light modules on one side.
    for (let i = 0; i + 11 <= cells.length; i++) {
      const s = cells.slice(i, i + 11)
      const a = s[0] && !s[1] && s[2] && s[3] && s[4] && !s[5] && s[6] && !s[7] && !s[8] && !s[9] && !s[10]
      const b = !s[0] && !s[1] && !s[2] && !s[3] && s[4] && !s[5] && s[6] && s[7] && s[8] && !s[9] && s[10]
      if (a || b) score += 40
    }
  }
  for (let y = 0; y < size; y++) line(modules[y])
  for (let x = 0; x < size; x++) line(modules.map((row) => row[x]))
  // Rule 2: 2 by 2 blocks of one colour.
  for (let y = 0; y + 1 < size; y++) {
    for (let x = 0; x + 1 < size; x++) {
      const c = modules[y][x]
      if (c === modules[y][x + 1] && c === modules[y + 1][x] && c === modules[y + 1][x + 1]) score += 3
    }
  }
  // Rule 4: how far the share of dark modules is from half.
  const dark = modules.reduce((sum, row) => sum + row.filter(Boolean).length, 0)
  score += Math.floor(Math.abs((dark * 100) / (size * size) - 50) / 5) * 10
  return score
}

/**
 * Encodes text as a QR code. Returns the square of modules (true is dark), without the quiet
 * zone: draw at least four light modules around it. Throws when the text is over 213 bytes.
 */
export function encodeQr(text: string): QrMatrix {
  const bytes = utf8(text)
  let version = 1
  while (version <= MAX_VERSION && capacity(version) < bytes.length) version++
  if (version > MAX_VERSION) throw new Error('Too much text for a QR code')
  const data = codewords(bytes, version)

  let best: { score: number; modules: boolean[][] } | null = null
  for (let mask = 0; mask < MASKS.length; mask++) {
    const grid = blank(version)
    placeData(grid, data)
    applyMask(grid, mask)
    writeFormat(grid, mask)
    const score = penalty(grid)
    if (!best || score < best.score) best = { score, modules: grid.modules }
  }
  return (best as { modules: boolean[][] }).modules
}

/** Each row as runs of one colour, so a row can be drawn with a few boxes instead of one per module. */
export function qrRuns(matrix: QrMatrix): { dark: boolean; length: number }[][] {
  return matrix.map((row) => {
    const runs: { dark: boolean; length: number }[] = []
    for (const dark of row) {
      const last = runs[runs.length - 1]
      if (last && last.dark === dark) last.length++
      else runs.push({ dark, length: 1 })
    }
    return runs
  })
}
