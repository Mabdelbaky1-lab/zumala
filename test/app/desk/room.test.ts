// How large the pieces are drawn, in the seven windows of the design. Only numbers: nothing is painted here.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LEAST, matIn, placeOf, screenOf, smallIn, threeIn, within, type Size } from '../../../src/app/desk/room.ts'

const WINDOWS: Size[] = [[1920, 1080], [1440, 900], [1280, 720], [1024, 768], [820, 1180], [390, 844], [320, 568]].map(([w, h]) => ({ w: w!, h: h! }))
const UPRIGHT = { w: 54, h: 85.6 }, WIDE = { w: 85.6, h: 54 }, SQUARE = { w: 1080, h: 1080 }, TALL = { w: 1080, h: 1920 }, A4 = { w: 297, h: 210 }
const isNear = (a: number, b: number): boolean => Math.abs(a - b) < 0.01
const sameShape = (a: Size, b: Size): boolean => isNear(a.w / a.h, b.w / b.h)

/** What the style sheet leaves for the pieces: beside the paper and the slip, below the tabs and the name. */
function stageIn({ w, h }: Size, slip: boolean): Size {
  const screen = screenOf(w)
  if (screen !== 'desk') return { w: w - (screen === 'phone' ? 32 : 48), h: 0 }
  const paper = slip ? Math.min(Math.max(300, w * 0.234), 360) : w <= 1365 ? w * 0.454 : Math.min(Math.max(560, w * 0.444), 680)
  return { w: w - paper - 28 - (slip ? 28 + (w <= 1400 ? 308 : 324) : 28), h: h - 64 - 54 - 18 }
}
const everywhere = (look: (stage: Size, window: Size, name: string) => void): void => {
  for (const window of WINDOWS) for (const slip of [false, true]) look(stageIn(window, slip), window, `${window.w} × ${window.h}${slip ? ', with a slip' : ''}`)
}

test('a phone, a tablet and a desk, as the style sheets divide them', () => {
  assert.deepEqual([320, 699, 700, 1279, 1280, 1920].map(screenOf), ['phone', 'phone', 'tablet', 'tablet', 'desk', 'desk'])
})

test('the three pieces of a person lie beside each other and keep their shapes', () => {
  everywhere((stage, window, name) => {
    for (const card of [UPRIGHT, WIDE]) for (const greeting of [SQUARE, TALL]) {
      const screen = screenOf(window.w), free = Math.max(0, stage.h - 260) // the letter lies above them
      const { card: front, greeting: picture } = threeIn(screen, { w: stage.w, h: free }, card, greeting)
      assert.ok(sameShape(front, card) && sameShape(picture, greeting), `${name}: the shapes`)
      if (screen === 'phone') assert.ok(2 * front.w + 12 <= stage.w + 0.01 && picture.w <= stage.w, `${name}: the width`)
      else assert.ok(2 * front.w + picture.w + 2 * (screen === 'desk' ? 24 : 20) <= stage.w + 0.01, `${name}: the width`)
      if (screen === 'desk' && card === UPRIGHT) {
        assert.ok(isNear(front.h, picture.h), `${name}: one height`)
        assert.ok(front.h <= Math.max(free, LEAST) + 0.01, `${name}: the height`)
      }
    }
  })
})

test('a piece is never so low that nobody can read it: rather the desk is scrolled', () => {
  const { card, greeting } = threeIn('desk', { w: 750, h: 40 }, UPRIGHT, SQUARE)
  assert.deepEqual([card.h, greeting.h], [LEAST, LEAST])
})

test('a wide card is not squeezed by a greeting beside it', () => {
  const { card, greeting } = threeIn('desk', { w: 743, h: 300 }, WIDE, SQUARE)
  assert.ok(card.w > 200, String(card.w))
  assert.ok(greeting.h > 270, String(greeting.h))
})

test('one large piece fits its place, with its foot in the window', () => {
  everywhere((stage, window, name) => {
    const screen = screenOf(window.w)
    for (const changing of [false, true]) {
      const place = placeOf(screen, stage, window, changing)
      for (const piece of [SQUARE, TALL, A4]) {
        const { w, h } = within(place, piece)
        assert.ok(sameShape({ w, h }, piece), `${name}: the shape`)
        assert.ok(w <= stage.w + 0.01 && h <= place.h + 0.01, `${name}: the size`)
        assert.ok(isNear(w, stage.w) || isNear(h, place.h), `${name}: as large as it can be`)
      }
      if (screen === 'phone') assert.ok(place.h <= window.h * (changing ? 0.38 : 0.62) + 0.01, `${name}: the settings below it can be seen`)
      if (screen === 'desk') assert.ok(place.h <= stage.h - 48, `${name}: the foot has its place`)
    }
  })
})

test('the mat holds the front and the back with what is cut off, or one of them larger', () => {
  everywhere((stage, window, name) => {
    const screen = screenOf(window.w), place = placeOf(screen, stage, window, false)
    for (const card of [UPRIGHT, WIDE]) {
      const both = matIn(screen, place, card, 2), one = matIn(screen, placeOf(screen, stage, window, true), card, 1)
      const [w, h] = [card.w + 6, card.h + 6]
      const wide = both.beside ? 2 * w + 6 : w, high = both.beside ? h : 2 * h
      assert.ok(wide * both.mm <= stage.w - 16, `${name}: both are ${wide * both.mm} wide in ${stage.w}`)
      if (screen === 'desk') assert.ok(high * both.mm <= place.h - 30, `${name}: both are ${high * both.mm} high in ${place.h}`)
      assert.ok(w * one.mm <= stage.w, `${name}: one is ${w * one.mm} wide`)
      assert.ok(card === WIDE || both.beside, `${name}: upright cards always lie beside each other`)
    }
  })
})

test('all at once: as many in a row as can be told apart', () => {
  assert.deepEqual(smallIn('desk', 743, 'card'), { n: 6, w: (743 - 12 - 5 * 14) / 6 })
  assert.equal(smallIn('desk', 743, 'certificate').n, 3)
  assert.equal(smallIn('phone', 358, 'greeting').n, 3)
  assert.equal(smallIn('tablet', 772, 'card').n, 5)
})
