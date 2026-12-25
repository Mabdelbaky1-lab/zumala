// The shapes that all drawings are made of.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { curve, disc, mirror, poly, put, rect, ring, star, stroke, type Point } from '../../src/lib/outline.ts'
import { colourAt } from '../../src/lib/seen.ts'

/** Which of these points does the shape paint? */
const painted = (d: string, ...points: Point[]): boolean[] => points.map(([x, y]) =>
  colourAt(
    [{ kind: 'drawing', id: 'd', box: { x: -100, y: -100, w: 200, h: 200 }, radius: 0, opacity: 1, marks: [{ fill: '#000000', d }] }],
    { x, y }) === '#000000')

test('a disc is round, and a ring has a hole', () => {
  assert.deepEqual(painted(disc(0, 0, 10), [0, 0], [9.9, 0], [7, 7], [7.2, 7.2], [0, 10.1]), [true, true, true, false, false])
  assert.deepEqual(painted(ring(0, 0, 10, 4), [0, 0], [7.9, 0], [8.1, 0], [0, -11.9], [0, 12.1]), [false, false, true, true, false])
})

test('a line has the thickness it was given, also in a corner, and a closed one keeps its middle free', () => {
  const line = stroke([[0, 0], [20, 0], [20, 20]], 4), frame = stroke([[0, 0], [20, 0], [20, 20], [0, 20]], 4, true)
  assert.deepEqual(painted(line, [10, 1.9], [10, 2.1], [-0.1, 0], [21.9, -1.9], [18.1, 10], [17.9, 10], [20, 20.1]), [
    true, false, false, true, true, false, false,
  ])
  assert.deepEqual(painted(frame, [10, 10], [10, 1.9], [1.9, 10], [-1.9, -1.9], [2.1, 2.1], [10, 18.1]), [
    false, true, true, true, false, true,
  ])
  assert.ok(Math.max(...stroke([[0, 0], [50, 1], [0, 2]], 4).match(/-?[\d.]+/g)!.map(Number)) < 56, 'a very sharp corner is no spike')
})

test('a star has eight points, a curve goes from its first point to its last, and a shape can be sized, turned and moved', () => {
  const far = star(5, 5, 10).map(([x, y]) => +Math.hypot(x - 5, y - 5).toFixed(3))
  assert.deepEqual(far, Array.from({ length: 8 }, () => [10, 7.654]).flat())
  assert.match(poly(...star(5, 5, 10)), /^M5 -5L/, 'the first point is at the top')
  const bent = curve([0, 0], [0, 10], [10, 10], [10, 0], 2)
  assert.deepEqual([bent, mirror(bent)[2]], [[[0, 0], [5, 7.5], [10, 0]], [-10, 0]])
  assert.equal(put(rect(0, 0, 4, 1), 10, 20, 2, 90), poly([10, 20], [10, 28], [8, 28], [8, 20]))
})
