// What a person changed by hand. It is kept beside the look and never inside it, so a better version of the look still takes the changes.
// One entry for each part, and every number is relative: one change holds with and without a photo, in every language and for
// everyone in the list.
import type { Colour } from './colour.ts'
import type { Layer, Look } from './design.ts'
import { SAFE, type Box } from './page.ts'

/**
 * dx, dy: in the units of the page. scale: 1 is as designed. corners: of a photo, 0 square, 1 a circle, and rounded between them.
 * oneLine: rather smaller letters than a second line, false: as designed. Words are not in here: they come from the list, the
 * office or its phrases.
 */
export type Change = { dx?: number; dy?: number; scale?: number; color?: Colour; hidden?: boolean; corners?: number; oneLine?: boolean }
export type Changes = Record<string, Change> // the id of a part -> what is different

/** The three shapes of a photo, as "Corners" offers them. */
export const CORNERS = { square: 0, round: 0.25, circle: 1 } as const
export type Corners = keyof typeof CORNERS
/** The shape that the photo of a look has now. */
export function cornersOf({ layers }: Pick<Look, 'layers'>): Corners | undefined {
  const photo = layers.find(layer => layer.kind === 'picture' && layer.from === 'photo')
  const radius = photo?.kind === 'picture' ? photo.radius ?? 0 : 0
  return photo && (!radius ? 'square' : radius >= Math.min(photo.box.w, photo.box.h) / 2 ? 'circle' : 'round')
}

/** The changes with a new one for these parts. Without a change they are as designed again, and what changes nothing is not kept. */
export function withChange(changes: Changes, ids: string | string[], change: Change = {}): Changes {
  const { dx, dy, scale, oneLine, ...rest } = change
  const kept: Change = {
    ...(dx && { dx }), ...(dy && { dy }), ...(scale && scale !== 1 && { scale }), ...(oneLine && { oneLine }), ...rest,
  }
  const others = Object.fromEntries(Object.entries(changes).filter(([id]) => ![ids].flat().includes(id)))
  return Object.keys(kept).length ? { ...others, ...Object.fromEntries([ids].flat().map(id => [id, kept])) } : others
}

/** The look with the changes in it: again a plain look, so layout() knows nothing about changes. */
export function changed(look: Look, by: Changes): Look & { byHand?: boolean } {
  const byHand = Object.values(by).some(change => change.color) // then layout() sees to it that all words can still be read
  return {
    ...look,
    layers: look.layers.map(layer => (Object.hasOwn(by, layer.id) ? apply(layer, by[layer.id]!, look) : layer)),
    ...(byHand && { byHand }),
  }
}

const SHORTEST = 0.3 // of the size: so small a long name may get before it breaks after all
// Around a photo with round corners, where the frame of the look ran to the edge
const AIR = { signature: 8, card: 4, greeting: 40, certificate: 10, poster: 4 }

/**
 * A photo with round corners stands free: inside the old frame, and clear of an edge that the old one ran over, or two of its
 * corners would be cut off with the paper. A circle needs a square frame besides. It stands in the middle, but in a mail it
 * hangs from the top, because the rows beside it can be fewer than in the look.
 */
function standing({ x, y, w, h }: Box, { kind, w: W, h: H }: Look, circle: boolean): Box {
  const inside = (at: number, size: number, page: number): [number, number] => {
    const from = Math.max(0, at), to = Math.min(page, at + size), free = at <= 0 || at + size >= page ? AIR[kind] : 0
    return [from + free, to - from - 2 * free]
  }
  const [left, wide] = inside(x, w, W), [top, high] = inside(y, h, H), side = Math.min(wide, high), mail = kind === 'signature'
  return !circle
    ? { x: left, y: top, w: wide, h: high }
    : { x: (mail ? Math.round : Number)(left + (wide - side) / 2), y: top + (mail ? 0 : (high - side) / 2), w: side, h: side }
}

function apply(given: Layer, { dx = 0, dy = 0, scale = 1, color, hidden = given.hidden, corners, oneLine }: Change, look: Look): Layer {
  // No knife cuts along the edge of a mail
  const { kind, w: W, h: H } = look
  const free = given.kind === 'picture' && given.from === 'photo' && corners && (corners === 1 || kind !== 'signature')
  const layer = free ? { ...given, box: standing(given.box, look, corners === 1), stretch: false } : given
  const mail = kind === 'signature', whole = mail ? Math.round : (n: number) => n, { x, y, w, h } = layer.box
  const seen = hidden === undefined ? {} : { hidden }
  /**
   * hold: the point that stays where it is, 0 left or top, 1 right or bottom. A part that runs off the page stays on that side,
   * and a ground stays a ground.
   */
  const grow = (at: number, size: number, by: number, page: number, hold: number): [number, number] => {
    const from = at <= 0, to = at + size >= page, now = whole(size * scale)
    return from && to ? [at, size] : [whole(at + (size - now) * (from ? 0 : to ? 1 : hold)) + (from || to ? 0 : whole(by)), now]
  }

  if (layer.kind === 'text') { // it grows from the side where its language begins, and from its baseline, so two languages stay on one line
    const { align = 'start', stand = 'top', size } = layer
    const arabic = layer.id.endsWith('Ar')
    const side = align === 'center' ? 0.5 : (align === 'start') === arabic ? 1 : 0
    /** An enlarged line loses room on its far side only, so it still begins where it began. */
    const room = ([at, size]: [number, number], by: number, page: number): [number, number] => {
      const from = Math.max(at, SAFE[kind]), to = Math.min(at + size, page - SAFE[kind])
      return [from + by, to - from]
    }
    const [X, W2] = mail ? [x + whole(dx), w] : room(grow(x, w, 0, W, side), dx, W)
    const [Y, H2] = mail ? [y + whole(dy), h] : room(grow(y, h, 0, H, stand === 'middle' ? 0.5 : stand === 'bottom' ? 1 : size / h), dy, H)
    return {
      ...layer,
      ...seen,
      box: { x: X, y: Y, w: W2, h: H2 },
      size: whole(size * scale),
      ...(color && { color }),
      ...(oneLine && { oneLine: SHORTEST, min: Math.min(SHORTEST, layer.min ?? 1) }),
    }
  }

  const from = layer.kind === 'picture' ? layer.whole ?? 'center' : 'center', english = /(^| )en( |$)/.test(layer.when ?? '')
  const across = grow(x, w, dx, W, from === 'center' ? 0.5 : (from === 'start') === english ? 0 : 1), down = grow(y, h, dy, H, 0.5)
  const box: Box = { x: across[0], y: down[0], w: across[1], h: down[1] }
  switch (layer.kind) {
    case 'shape': return { ...layer, ...seen, box, ...(color && { fill: color }) }
    case 'code': return { ...layer, ...seen, box } // black on white, or no phone reads it
    case 'picture':
      return {
        ...layer,
        ...seen,
        box,
        ...(color && layer.from === 'logo' && { picked: color }),
        ...(corners !== undefined && { radius: (corners * Math.min(box.w, box.h)) / 2 }),
      }
    case 'outline':
      return {
        ...layer,
        ...seen,
        box,
        ...(color && {
          marks: layer.marks.map(({ fill, line, ...mark }) => ({ ...mark, ...(fill && { fill: color }), ...(line && { line: color }) })),
        }),
      }
    // A woven band takes its threads from the company colour
    case 'drawing': return { ...layer, ...seen, box, ...(color && layer.colors && { colors: [color, ...layer.colors.slice(1)] }) }
  }
}
