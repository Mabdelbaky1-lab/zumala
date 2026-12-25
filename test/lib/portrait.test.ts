// The drawn portraits of the sample: src/lib/portrait.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { DrawingItem, Mark } from '../../src/lib/page.ts'
import { portrait, type Portrait } from '../../src/lib/portrait.ts'
import { colourAt } from '../../src/lib/seen.ts'

const KINDS: Portrait['kind'][] = ['hijab', 'ghutra', 'short', 'curls', 'long', 'bun', 'bald']

test('every kind of portrait is drawn, and no two look the same', () => {
  const drawn = KINDS.map(kind => portrait({ kind, skin: 2, wear: '#7a3f4b' }))
  assert.equal(new Set(drawn).size, KINDS.length)
  for (const svg of drawn) assert.doesNotMatch(svg, /undefined|NaN/)
})

test('no wall shows between the neck, the collar and the jacket', () => {
  const svg = portrait({ kind: 'bald', skin: 2, wear: '#7a3f4b', shirt: '#dfe9f2' }), sheet = { x: 0, y: 0, w: 120, h: 150 }
  const marks = [...svg.matchAll(/<path d="([MLCZ\d. ]+)" fill="(#\w+)"/g)].map(([, d, fill]): Mark => ({ d: d!, fill: fill! }))
  const drawing: DrawingItem = { kind: 'drawing', id: 'portrait', box: sheet, radius: 0, opacity: 1, marks }, holes: string[] = []
  for (let x = 50; x <= 70; x += 0.5) for (let y = 100; y <= 130; y += 0.5) {
    if (colourAt([drawing], { x, y }) === '#ffffff') holes.push(`${x} ${y}`)
  }
  assert.deepEqual(holes, [])
})
