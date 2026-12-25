// One colour of a company becomes a full set, and everything written in it can be read.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  contrast, linesOn, palette, parse, readable, ROLES, signOn, threads, toHex, toLCH, warmed, type Palette,
} from '../../src/lib/colour.ts'
import { whiteOn } from '../../src/lib/say.ts'

/** Every hue, every lightness, every strength: 24 x 19 x 4 colours, and the hard cases by hand. */
const ALL = [
  '#ffc42e', '#ffff00', '#fffbe6', '#ffffff', '#000000', '#0a0a0a', '#39ff14', '#00ffff', '#ff6b57', '#e8590c', '#808080',
  '#c0c0c0', '#1c50a8', '#b3203d', '#006c35', '#ed1c24',
]
for (let hue = 0; hue < 360; hue += 15) for (const strength of [0.02, 0.08, 0.15, 0.25]) {
  for (let light = 0.15; light < 1; light += 0.1) ALL.push(toHex([light, strength, hue]))
  for (let light = 0.5; light < 0.7; light += 0.02) ALL.push(toHex([light, strength, hue])) // where letters turn from white to dark
}

const reads = (name: string, least: number, pairs: (p: Palette) => [words: string, ground: string][]) => test(name, () => {
  for (const brand of ALL) {
    for (const [words, ground] of pairs(palette(brand))) {
      assert.ok(contrast(words, ground) >= least, `${brand}: ${words} on ${ground} is ${contrast(words, ground).toFixed(2)}`)
    }
  }
})
reads('text on the company colour can be read, whatever the colour', 4.5, p => [[p.onBrand, p.brand]])
reads('small text on the company colour too', 4.5, p => [[p.softBrand, p.brand]])
reads('text in the company colour can be read on every light surface', 4.5, p => [
  [p.brandText, p.paper], [p.brandText, p.tint], [p.brandText, p.cream],
])
reads('grey text can be read on every light surface', 4.5, p => [[p.soft, p.paper], [p.soft, p.tint], [p.soft, p.cream]])
reads('the dark surface carries small text', 7, p => [[p.onDeep, p.deep], [p.cream, p.deep]])
reads('and quiet text', 4.5, p => [[p.softDeep, p.deep]])
reads('names are nearly black', 10, p => [[p.ink, p.paper], [p.ink, p.tint]])

test('letters on the company colour are dark exactly when the page says so', () => {
  for (const brand of ALL) {
    const says = whiteOn(contrast('#ffffff', brand)).en.endsWith('so the letters turn dark.')
    assert.equal(palette(brand).onBrand !== '#ffffff', says, brand)
  }
})

test('the company colour is never changed, and every role has a plain colour', () => {
  for (const brand of ALL) {
    const all = palette(brand)
    assert.equal(all.brand, brand)
    assert.deepEqual(Object.keys(all).sort(), [...ROLES].sort())
    for (const colour of Object.values(all)) assert.match(colour, /^#[\da-f]{6}$/)
  }
})

test('signs and grains of a band stand out from the ground', () => {
  for (const brand of ALL) {
    const [ground, sign, grain] = threads(palette(brand)) as [string, string, string]
    assert.ok(contrast(sign, ground) >= 7, brand)
    assert.ok(contrast(grain, ground) >= 2.5, brand)
  }
  const [ground, , grain] = threads(palette('#1c50a8', '#14306b')) as [string, string, string]
  assert.ok(contrast(grain, ground) >= 2.5, 'also when the second colour of the company is as dark as the ground')
})

test('there and back gives the same colour', () => {
  for (const colour of ['#1c50a8', '#ffc42e', '#b3203d']) assert.equal(toHex(toLCH(colour)), colour)
})

test('the sign of the day can be seen on every company colour, and the sun stays warm', () => {
  for (let hue = 0; hue < 360; hue += 15) {
    for (const light of [0.2, 0.4, 0.55, 0.7, 0.85, 0.96]) {
      for (const strength of [0, 0.08, 0.2]) for (const second of [undefined, '#1c50a8', '#1b7f6b', '#f2b84b']) {
        const brand = toHex([light, strength, hue]), p = palette(brand, second)
        assert.ok(contrast(signOn(p, brand), brand) >= 1.6, `${brand} ${second}`)
        if (second?.startsWith('#1')) assert.notEqual(warmed(p).spark, second)
      }
    }
  }
  assert.equal(signOn(palette('#e8622c'), '#e8622c', '#ffffff'), '#ffffff', 'a colour picked by hand stays, if it can be seen')
})

test('a colour that can be read stays exactly as it was picked, any other moves as little as possible', () => {
  assert.equal(readable('#1c50a8', ['#ffffff'], 4.5), '#1c50a8')
  assert.ok(contrast(readable('#ffd400', ['#ffffff'], 4.5), '#ffffff') < 5)
  assert.ok(contrast(readable('#5a3a10', ['#331a0b'], 4.5), '#331a0b') >= 4.5)
  assert.deepEqual(
    [readable('#1c50a8', ['#ffffff', '#6b6b6b'], 7), readable('#1c50a8', ['#000000', '#949494'], 7)],
    ['#000000', '#ffffff'],
    'where no colour fits all grounds, the one that comes closest')
})

test('a quiet line stays quiet in every colour that somebody picks, on every ground, and it can always be seen', () => {
  for (const brand of ALL) {
    const p = palette(brand)
    for (const ground of [p.paper, p.brand, p.ink, p.spark]) for (const wish of [p.ink, p.brand, p.spark]) {
      const away = contrast(linesOn(ground, wish), ground)
      assert.ok(away > 1.02 && away <= 1.3, `${wish} on ${ground}: ${away.toFixed(3)}`)
    }
  }
  assert.equal(linesOn('#ffffff', '#dce5f5'), '#dce5f5', 'a colour that is quiet by itself stays as it was picked')
  assert.equal(linesOn('#1c50a8', '#efab5c'), '#4a6497', 'gold on blue is a thin gold, and no violet, which lies between the two')
})

test('a colour may be typed the usual ways, and anything else becomes a calm blue', () => {
  assert.deepEqual(['#1C50A8', '1c50a8', ' #1c50a8 ', '#15a'].map(parse), ['#1c50a8', '#1c50a8', '#1c50a8', '#1155aa'])
  for (const wrong of ['', 'blue', '#12', '#12345g', 'url(x)']) assert.equal(parse(wrong), '#1c50a8', wrong)
})
