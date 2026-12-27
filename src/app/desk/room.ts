// How large everything on the desk is drawn, in CSS pixels. Plain arithmetic, so that every window can be tried without a browser.
import type { Kind } from '../../lib/index.ts'

export type Size = { w: number; h: number }
/** The three layouts of the style sheets. On a desk the paper lies beside the pieces. */
export type Screen = 'phone' | 'tablet' | 'desk'
export const screenOf = (width: number): Screen => (width < 700 ? 'phone' : width < 1280 ? 'tablet' : 'desk')

/** A piece as large as its place allows. */
export function within(place: Size, piece: Size): Size {
  const scale = Math.min(place.w / piece.w, place.h / piece.h)
  return { w: piece.w * scale, h: piece.h * scale }
}
const wide = (piece: Size, w: number): Size => within({ w, h: Infinity }, piece)

/** Lower than this nobody can read a card. Then the desk is scrolled. */
export const LEAST = 230
const GAP: Record<Screen, number> = { phone: 12, tablet: 20, desk: 24 }

/** Front, back and greeting. place: the width of the desk, and what the letter above them has left of its height. */
export function threeIn(screen: Screen, place: Size, card: Size, greeting: Size): { card: Size; greeting: Size } {
  // Two halves, and the greeting over the whole width below them
  if (screen === 'phone') return { card: wide(card, (place.w - GAP.phone) / 2), greeting: wide(greeting, Math.min(place.w, 420)) }
  const room = place.w - 2 * GAP[screen], h = screen === 'desk' ? Math.max(place.h, LEAST) : Infinity
  if (card.w < card.h) {
    const high = Math.min(room / ((2 * card.w) / card.h + greeting.w / greeting.h), h)
    return { card: within({ w: Infinity, h: high }, card), greeting: within({ w: Infinity, h: high }, greeting) }
  }
  // Were wide cards as high as the greeting, all three would be tiny. So the greeting takes its share of the width, and they get the rest.
  const picture = within({ w: room * 0.4, h }, greeting)
  return { card: wide(card, (room - picture.w) / 2), greeting: picture }
}

/** Below a large piece stands one line with its size and its buttons. */
const FOOT = 48
/**
 * What one large piece may take. Beside the paper that is everything above its foot. In a smaller window the settings stand below it,
 * so it leaves room for them, and more of it while somebody changes a part and looks at both.
 */
export function placeOf(screen: Screen, stage: Size, window: Size, changing: boolean): Size {
  const h = screen === 'desk' ? stage.h - FOOT
    : changing ? window.h * (screen === 'phone' ? 0.38 : 0.42)
    : screen === 'phone' ? window.h * 0.62 : Math.max(320, window.h - 310)
  return { w: stage.w, h }
}

const CUT = 3, BETWEEN = 6 // mm: what a print shop cuts away on every side, and the room between front and back
/**
 * How many pixels a millimetre has on the mat. sides: front and back, or only the one whose part is being changed. Two upright cards
 * always lie beside each other, two wide ones below each other where that makes them larger.
 */
export function matIn(screen: Screen, place: Size, card: Size, sides: 1 | 2): { mm: number; beside: boolean } {
  const [w, h] = [card.w + 2 * CUT, card.h + 2 * CUT], edge = screen === 'desk' ? 60 : 24, words = 42 // "Front" and "Back" below them
  const scale = (wide: number, high: number, below: number): number => Math.min((place.w - edge) / wide, (place.h - below) / high)
  if (sides === 1) return { mm: scale(w + 10, h + 6, screen === 'desk' ? 32 : 16), beside: true }
  const row = scale(2 * w + BETWEEN + 2, h, words), pile = scale(w, 2 * h, 2 * words)
  return card.w > card.h && pile > row ? { mm: pile, beside: false } : { mm: row, beside: true }
}

const IN_A_ROW: Record<Screen, Record<Exclude<Kind, 'poster'>, number>> = {
  phone: { signature: 1, card: 3, greeting: 3, certificate: 2 },
  tablet: { signature: 2, card: 5, greeting: 5, certificate: 3 },
  desk: { signature: 2, card: 6, greeting: 6, certificate: 3 },
}
/** The same numbers as .d-grid in desk.css: a picture that is narrower than its place shows a pale line beside it. */
const BESIDE: Record<Screen, { gap: number; edge: number }> = {
  phone: { gap: 12, edge: 0 }, tablet: { gap: 14, edge: 6 }, desk: { gap: 14, edge: 6 },
}
/** All at once: n beside each other, each so wide. */
export function smallIn(screen: Screen, width: number, kind: Exclude<Kind, 'poster'>): { n: number; w: number } {
  const n = IN_A_ROW[screen][kind], { gap, edge } = BESIDE[screen]
  return { n, w: (width - 2 * edge - (n - 1) * gap) / n }
}
