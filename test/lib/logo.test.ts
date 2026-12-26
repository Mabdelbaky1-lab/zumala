// Logos the way they arrive. The pictures are made here from numbers, with soft edges and with the dirt that a JPG leaves around them.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { palette } from '../../src/lib/colour.ts'
import { layout } from '../../src/lib/layout.ts'
import { oneColour, readLogo, type Pixels } from '../../src/lib/logo.ts'
import { detailsOf } from '../../src/lib/person.ts'
import { SAMPLE_OFFICE, SAMPLE_PEOPLE } from '../../src/lib/sample.ts'
import { COLOUR, dressed, pageOf, paper } from './kit.ts'

type RGB = [number, number, number]
type Part = [colour: string, cover: (x: number, y: number) => number]
const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as RGB
const far = (a: string, b: string) => Math.max(...rgb(a).map((value, i) => Math.abs(value - rgb(b)[i]!)))
const disc = (X: number, Y: number, r: number) => (x: number, y: number) => r + 0.5 - Math.hypot(x - X, y - Y)

/**
 * ground: a colour, nothing, or a colour for every place. parts: how much of a colour covers a pixel, 0 to 1. dirt: around the
 * edges, as in a JPG.
 */
function make(width: number, height: number, ground: string | null | ((x: number, y: number) => RGB), parts: Part[], dirt = 0): Pixels {
  const data = new Uint8ClampedArray(width * height * 4)
  let seed = 7
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let colour: RGB = typeof ground === 'function' ? ground(x, y) : ground ? rgb(ground) : [0, 0, 0], alpha = ground ? 1 : 0, edge = false
    for (const [ink, cover] of parts) {
      const share = Math.min(1, Math.max(0, cover(x, y))), own = rgb(ink)
      if (Math.abs(cover(x, y) - 0.5) < 6) edge = true
      if (!share) continue
      colour = alpha ? (colour.map((value, i) => value + (own[i]! - value) * share) as RGB) : own
      alpha += (1 - alpha) * share
    }
    const noise = dirt && edge ? ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2 * dirt : 0
    data.set([...colour.map(value => value + noise), alpha * 255], (y * width + x) * 4)
  }
  return { data, width, height }
}
const at = ({ data, width }: Pixels, x: number, y: number) => [...data.subarray((y * width + x) * 4, (y * width + x) * 4 + 4)]
const middle = (picture: Pixels) => at(picture, picture.width >> 1, picture.height >> 1)

test('a white box and a wide margin go away, and the colour stays exactly the same', () => {
  const { ground, own, colours } = readLogo(make(300, 200, '#ffffff', [['#1c50a8', disc(150, 100, 40)]], 12))
  assert.equal(ground, 'box')
  assert.ok(Math.abs(own.width - 81) < 5 && Math.abs(own.height - 81) < 5, `${own.width} x ${own.height}`)
  assert.equal(at(own, 0, 0)[3], 0)
  assert.deepEqual(middle(own), [...rgb('#1c50a8'), 255])
  assert.ok(far(colours[0]!, '#1c50a8') < 5)
})

test('dirt in the empty part of a JPG does not become specks on a dark card', () => {
  const logo = readLogo(make(300, 200, '#ffffff', [['#1c50a8', disc(150, 100, 40)]], 24))
  const { width, height } = logo.sign!
  const white = oneColour(logo, '#ffffff')
  let specks = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) if (Math.hypot(x - width / 2, y - height / 2) > 44 && at(white, x, y)[3]! > 12) specks++
  }
  assert.equal(specks, 0)
})

test('a white sign on a coloured square keeps its square on light grounds and leaves it on dark ones', () => {
  const logo = readLogo(make(200, 200, '#5b3a8c', [['#ffffff', disc(100, 100, 50)]], 10))
  assert.deepEqual([logo.ground, logo.own.width, logo.pale], ['tile', 200, false])
  assert.ok(logo.sign!.width < 110)
  assert.ok(far(logo.colours[0]!, '#5b3a8c') < 5)
  assert.deepEqual(middle(oneColour(logo, '#ffffff')), [255, 255, 255, 255])
  const tile = (sign: string) => readLogo(make(200, 200, '#101010', [[sign, disc(100, 100, 60)]])).colours
  assert.deepEqual([tile('#e2202c'), tile('#ffffff')], [['#e2202c'], ['#101010']], 'black counts only when there is no other colour')
})

test('a square with round corners, as every app has one, is a coloured square too', () => {
  const corner = (x: number, y: number) => 40.5 - Math.hypot(Math.max(40 - x, x - 159, 0), Math.max(40 - y, y - 159, 0))
  const { ground, colours } = readLogo(make(200, 200, null, [['#7a2e4d', corner], ['#e8b04a', disc(100, 100, 50)]]))
  assert.deepEqual([ground, colours], ['tile', ['#7a2e4d', '#e8b04a']])
})

test('a clean PNG stays as it is, only the empty margin goes', () => {
  const { ground, own, colours } = readLogo(make(240, 160, null, [['#b3203d', disc(120, 80, 30)]]))
  assert.deepEqual([ground, colours[0]], ['clear', '#b3203d'])
  assert.ok(Math.abs(own.width - 61) < 3)
  assert.deepEqual(at(own, 30, 30), [...rgb('#b3203d'), 255])
})

test('a white logo is found, and on a light card the layout asks for it in the colour of the company', () => {
  const { pale, colours } = readLogo(make(240, 160, null, [['#ffffff', disc(120, 80, 30)]]))
  assert.deepEqual([pale, colours], [true, []])
  const asked: (string | undefined)[] = []
  const picture = (name: string, ink?: string) => {
    if (name === 'l') asked.push(ink)
    return { w: 480, h: 300, pale: name === 'l' && !ink }
  }
  const logo = layout(
    dressed(pageOf('card', 'weave', 'front')),
    detailsOf(SAMPLE_PEOPLE[1]!, { ...SAMPLE_OFFICE, logo: 'l' }),
    { ...paper, picture }).items.find(({ id }) => id === 'logo')
  assert.equal(asked.at(-1), palette(COLOUR).brandText)
  assert.equal(logo?.kind === 'image' && logo.ink, palette(COLOUR).brandText)
})

test('a photo is left alone, and never becomes a white rectangle', () => {
  const logo = readLogo(make(
    200,
    150,
    (x, y) => [120 + x * 0.6, 100 + y * 0.8, 70 + ((x * 7 + y * 3) % 40)],
    [['#1f5136', disc(100, 75, 40)]]))
  assert.deepEqual([logo.ground, logo.colours], ['busy', []])
  assert.equal(oneColour(logo, '#ffffff'), logo.own)
})

test('two parts that touch can be told apart in one colour, and one flat colour stays full', () => {
  const two = oneColour(readLogo(make(240, 160, '#ffffff', [['#0e6f78', disc(90, 80, 40)], ['#f2b84b', disc(150, 80, 40)]])), '#ffffff')
  const y = two.height >> 1
  const light = at(two, two.width - 20, y)[3]!
  assert.ok(at(two, 20, y)[3]! > 250)
  assert.ok(light < 160 && light > 100)
  assert.equal(at(oneColour(readLogo(make(200, 160, '#ffffff', [['#0e6f78', disc(100, 80, 40)]])), '#ffffff'), 40, 40)[3], 255)
  const onNavy = oneColour(readLogo(make(240, 160, '#14305a', [['#ffffff', disc(90, 80, 40)], ['#6fa8dc', disc(150, 80, 40)]])), '#ffffff')
  assert.deepEqual(
    [20, onNavy.width - 20].map(x => at(onNavy, x, onNavy.height >> 1)[3]! > 250),
    [true, false],
    'on a dark ground the light part is the strong one')
})

test('a picture without anything in it does no harm', () => {
  const empty = readLogo(make(40, 30, null, []))
  assert.deepEqual([empty.colours, empty.own.width, oneColour(empty, '#ffffff').data.some(Boolean)], [[], 40, false])
})

test('of two good colours the one that carries white words comes first, the other becomes the bright thread', () => {
  const [ground, thread] = readLogo(make(
    300,
    200,
    '#ffffff',
    [['#e8622c', disc(100, 100, 60)], ['#0e6f78', disc(220, 100, 52)]],
    8)).colours as [string, string]
  assert.ok(far(ground, '#0e6f78') < 6, ground)
  assert.ok(far(thread, '#e8622c') < 6, thread)
  assert.equal(palette(ground, thread).spark, thread)
  const black = readLogo(make(300, 200, '#ffffff', [['#111111', disc(100, 100, 60)], ['#c8102e', disc(220, 100, 40)]]))
  assert.ok(far(black.colours[0]!, '#c8102e') < 6, 'red says more about a company than black')
  assert.notEqual(palette('#c8102e', '#111111').spark, '#111111')
})
