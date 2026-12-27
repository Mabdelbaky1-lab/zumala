// Reads a QR code back, for the tests. It takes nothing from src/lib/qr.ts, so a mistake there cannot hide itself here.
// A phone repairs a damaged code. This reader does not: one wrong square in the data, and it says nothing.

/** Codes of the sizes 1 to 20 in the two levels that a card uses: the check bytes of one block, and the number of blocks. */
const BLOCKS: Record<string, [check: number, count: number][]> = {
  L: [
    [7, 1], [10, 1], [15, 1], [20, 1], [26, 1], [18, 2], [20, 2], [24, 2], [30, 2], [18, 4],
    [20, 4], [24, 4], [26, 4], [30, 4], [22, 6], [24, 6], [28, 6], [30, 6], [28, 7], [28, 8],
  ],
  M: [
    [10, 1], [16, 1], [26, 1], [18, 2], [24, 2], [16, 4], [18, 4], [22, 4], [22, 5], [26, 5],
    [30, 5], [22, 8], [22, 9], [24, 9], [24, 10], [28, 10], [28, 11], [26, 13], [26, 14], [26, 16],
  ],
}
/** Where the middles of the small marks stand, for the sizes 1 to 20. */
const MARKS = [
  [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50],
  [6, 30, 54], [6, 32, 58], [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70], [6, 26, 50, 74], [6, 30, 54, 78], [6, 30, 56, 82],
  [6, 30, 58, 86], [6, 34, 62, 90],
]
/** The eight patterns, by the row and the column of a square. */
const PATTERNS: ((r: number, c: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0, r => r % 2 === 0, (_, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0,
  (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2 === 0, (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
]

const POWERS = [1]
while (POWERS.length < 255) { const next = POWERS.at(-1)! * 2; POWERS.push(next > 255 ? next ^ 0x11d : next) }
const times = (a: number, b: number): number => (a && b ? POWERS[(POWERS.indexOf(a) + POWERS.indexOf(b)) % 255]! : 0)

/** The text in the code, or nothing when a single square of it is wrong. */
export function readCode(dark: boolean[][]): string | undefined {
  const across = dark.length, size = (across - 17) / 4, middles = MARKS[size - 1]
  if (!middles || !standsOnItsMarks(dark)) return undefined

  // Level and pattern stand beside the first corner mark, with ten bits that prove them
  const places = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]]
  const format = places.reduce((bits, [r, c]) => bits * 2 + Number(dark[r!]![c!]), 0) ^ 0b101010000010010
  let rest = format
  for (let bit = 14; bit >= 10; bit--) if (rest & (1 << bit)) rest ^= 0b10100110111 << (bit - 10)
  const level = ({ 1: 'L', 0: 'M' } as Record<number, string>)[format >> 13], pattern = PATTERNS[(format >> 10) & 7]!
  if (rest || !level) return undefined

  const isMark = (r: number, c: number): boolean =>
    r === 6 || c === 6 || (r < 9 && (c < 9 || c >= across - 8)) || (r >= across - 8 && c < 9)
    || (size > 6 && ((r < 6 && c >= across - 11) || (c < 6 && r >= across - 11)))
    || middles.some(y => middles.some(x => Math.abs(r - y) < 3 && Math.abs(c - x) < 3
      && !((y === 6 && x === 6) || (y === 6 && x === middles.at(-1)) || (x === 6 && y === middles.at(-1)))))
  const bits: number[] = []
  for (let right = across - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right--
    for (let step = 0; step < across; step++) for (const c of [right, right - 1]) {
      const r = up ? across - 1 - step : step
      if (!isMark(r, c)) bits.push(Number(dark[r]![c]! !== pattern(r, c)))
    }
  }
  const bytes = Array.from({ length: bits.length >> 3 }, (_, i) => parseInt(bits.slice(8 * i, 8 * i + 8).join(''), 2))

  // The bytes of all blocks were dealt out like cards. The later blocks can have one more.
  const [check, count] = BLOCKS[level]![size - 1]!, each = Math.floor(bytes.length / count) - check, longer = bytes.length % count
  const blocks = Array.from({ length: count }, (): number[] => [])
  let next = 0
  for (let i = 0; i <= each; i++) blocks.forEach((block, b) => { if (i < each || b >= count - longer) block.push(bytes[next++]!) })
  const data = blocks.flat()
  for (let i = 0; i < check; i++) for (const block of blocks) block.push(bytes[next++]!)
  const isWhole = (block: number[]) => Array.from({ length: check }, (_, power) =>
    block.reduce((sum, byte) => times(sum, POWERS[power]!) ^ byte, 0)).every(sum => sum === 0)
  if (!blocks.every(isWhole)) return undefined

  const stream = data.map(byte => byte.toString(2).padStart(8, '0')).join(''), begin = size < 10 ? 12 : 20
  if (!stream.startsWith('0100')) return undefined // letters as bytes
  const length = parseInt(stream.slice(4, begin), 2)
  const letters = Array.from({ length }, (_, i) => parseInt(stream.slice(begin + 8 * i, begin + 8 * i + 8), 2))
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(letters))
}

/** The three corner marks, and the two dotted lines between them. */
function standsOnItsMarks(dark: boolean[][]): boolean {
  const last = dark.length - 7, seven = [0, 1, 2, 3, 4, 5, 6]
  const corner = (top: number, left: number) => seven.every(r => seven.every(c =>
    dark[top + r]![left + c] === (Math.max(Math.abs(r - 3), Math.abs(c - 3)) !== 2)))
  const dots = dark.slice(8, last - 1).every((row, i) => row[6] === (i % 2 === 0) && dark[6]![i + 8] === (i % 2 === 0))
  return corner(0, 0) && corner(0, last) && corner(last, 0) && dots
}
