// A click on a page: which part is it, what can be changed on it, and the numbers that the panel beside it shows.
// The change itself is made in change.ts, and the names of the parts are in say.ts.
import type { Change } from './change.ts'
import { linesOn, logoOn, signOn, type Role } from './colour.ts'
import { holds, type Design, type Look, type Words } from './design.ts'
import type { Picture } from './layout.ts'
import { isGround, SAFE, type Box, type ImageItem, type Item, type Page } from './page.ts'
import { groundOf, legible, letterBoxes } from './seen.ts'

/** Words are where their letters are, not in the empty room around them. */
const seenAt = (item: Item): Box[] => (item.kind === 'text' ? letterBoxes(item) : [item.box])
const between = (least: number, value: number, most: number): number => Math.min(Math.max(value, least), Math.max(least, most))

/**
 * The part under a pointer, front ones first. reach: how far a finger may miss, in the units of the page; then the nearest
 * part answers. The ground answers only when nothing else does. The item says which part it is and which details are in it.
 */
export function partAt(page: Page, x: number, y: number, reach = 0): Item | undefined {
  const away = (box: Box) => Math.hypot(Math.max(box.x - x, 0, x - box.x - box.w), Math.max(box.y - y, 0, y - box.y - box.h))
  const items = page.items.toReversed().map(item => ({ item, far: Math.min(...seenAt(item).map(away)) }))
  const ground = ({ item }: { item: Item }) => isGround(page, item.box)
  const [nearest] = items.filter(one => !ground(one) && one.far <= reach).sort((a, b) => a.far - b.far)
  return (nearest ?? items.find(one => ground(one) && !one.far))?.item
}

/** The box around a part, for the frame that shows it. */
export function frameOf(page: Page, id: string): Box | undefined {
  const boxes = page.items.filter(item => item.id === id).flatMap(seenAt)
  if (!boxes.length) return undefined
  const x = Math.min(...boxes.map(box => box.x)), y = Math.min(...boxes.map(box => box.y))
  return { x, y, w: Math.max(...boxes.map(box => box.x + box.w)) - x, h: Math.max(...boxes.map(box => box.y + box.h)) - y }
}

// ---- what can be changed

export type Offer = 'size' | 'place' | 'colour' | 'words' | 'list' | 'off'
const ONCE = /^(greeting|wish|found|please|heading|before|after|signer|signerTitle|office|mark|address|officePhone|web)(Ar|En)?$/
const saidOnce = (words: Words): boolean => words.every(word => typeof word === 'string' || ONCE.test(word.field))

/**
 * What the panel shows for a part. words: written once for everyone. list: they come from the list, so the panel leads to that
 * row instead of taking a second, different text.
 */
export function offers({ kind, layers }: Pick<Look, 'kind' | 'layers'>, id: string): Offer[] {
  const layer = layers.find(layer => layer.id === id)
  if (!layer) return []
  const moves: Offer[] = kind === 'signature' ? ['size'] : ['size', 'place'] // in a signature the parts push each other, and nothing floats
  if (['ground', 'plate', 'roof'].includes(id)) return ['colour'] // words stand on them that nobody could read without them
  switch (layer.kind) {
    case 'text': return [...moves, 'colour', saidOnce(layer.words) ? 'words' : 'list', 'off']
    case 'picture': return [...moves, ...(layer.from === 'logo' ? ['colour' as const] : []), 'off']
    case 'code': return [...moves, 'off']
    case 'drawing': // a woven band takes its threads from the colour of the office
      return layer.draw === 'scene' || layer.draw === 'picture' ? []
        : layer.draw === 'sign' ? [...moves, 'colour', 'off']
        : layer.draw === 'lines' && layer.colors ? ['colour', 'off']
        : ['off']
    case 'shape': case 'outline': return ['colour', 'off']
  }
}

/** The parts that can be switched off, both languages of a detail as one: for the ticks, and for "Show the hidden part". */
export function partsIn(design: Design): { ids: string[]; hidden: boolean }[] {
  const parts = new Map<string, { ids: string[]; hidden: boolean }>()
  for (const { id, when, hidden = false } of design.layers) {
    if (!holds(when, design.version) || !offers(design, id).includes('off')) continue
    const name = id.replace(/(Ar|En)$/, ''), part = parts.get(name) ?? { ids: [], hidden: true }
    if (!part.ids.includes(id)) part.ids.push(id)
    part.hidden &&= hidden
    parts.set(name, part)
  }
  return [...parts.values()]
}

// ---- the numbers in the panel

export type Panel = {
  id: string
  item: Item                            // its fields lead back to the list, and its fit says whether the words had to get smaller
  offers: Offer[]
  frame: Box
  unit: 'pt' | 'mm' | 'px'
  // The height of letters, as it was asked for: a long text may be smaller on this page. Of everything else the width.
  size: number
  sizeStep: number
  top: number                           // from the upper edge of the page, in its units
  side: number                          // from the edge where the words begin
  from: 'right' | 'left' | 'middle'
  free: { side: boolean; top: boolean } // can it move sideways, up and down? What runs off the page stays on that edge.
  placeStep: number
  key: number                           // one press on an arrow key. Ten times as much with Shift.
  colours: { role: Role; shown: string }[] // three samples, as they would look here: words can be read in each of them
  pair?: number                         // an Arabic line beside an English one: its letters in per cent of the English ones
}
const POINT = 25.4 / 72 // mm
/** The main colour, the second one and the bright one. */
const SAMPLES: Role[] = ['ink', 'brand', 'spark']

export function panelFor(design: Design, page: Page, id: string): Panel | undefined {
  const item = page.items.findLast(item => item.id === id), frame = frameOf(page, id)
  if (!item || !frame) return undefined
  const paper = page.unit === 'mm'
  const letters = item.kind === 'text'
  const size = letters ? item.full : item.box.w
  const from = letters ? (item.align === 'center' ? 'middle' : item.align) : 'left'
  const layer = design.layers.find(layer => layer.id === id), drawn = layer?.kind === 'drawing' ? layer.draw : undefined
  const ground = groundOf(page, item)
  /** What a colour becomes here: the same as layout() makes of one that was picked. */
  const shown = (wish: string): string => letters ? legible(page, item, wish)
    : layer?.kind === 'picture' ? logoOn(ground, wish)
    : drawn === 'lines' ? linesOn(ground, wish)
    : drawn === 'sign' ? signOn(design.colours, ground, wish)
    : wish
  const free = {
    side: letters || (frame.x >= 0 && frame.x + frame.w <= page.w),
    top: letters || (frame.y >= 0 && frame.y + frame.h <= page.h),
  }
  const sister = id.endsWith('Ar') ? page.items.find(other => other.id === id.slice(0, -2) + 'En') : undefined
  return {
    id,
    item,
    offers: offers(design, id).filter(offer => offer !== 'place' || free.side || free.top),
    frame,
    free,
    unit: !paper ? 'px' : letters ? 'pt' : 'mm',
    size: paper && letters ? size / POINT : size, sizeStep: page.kind === 'greeting' ? 4 : page.kind === 'certificate' || !paper ? 1 : 0.5,
    top: frame.y,
    side: from === 'right' ? page.w - frame.x - frame.w : from === 'left' ? frame.x : frame.x + frame.w / 2 - page.w / 2,
    from,
    placeStep: paper ? 0.5 : 5, key: paper ? 0.1 : 1,
    colours: SAMPLES.map(role => ({ role, shown: shown(design.colours[role]) })),
    ...(sister?.kind === 'text' && { pair: (size / sister.full) * 100 }),
  }
}

/** The change that gives a part this size, but never less than a third or more than three times what the look gives it. */
export const resized = (panel: Panel, change: Change = {}, size: number): Change =>
  ({ ...change, scale: +between(0.3, ((change.scale ?? 1) * size) / panel.size, 3).toFixed(4) })

/**
 * Dragging a photo inside its frame, or moving it with the arrow keys, by so many units of the page. Gives its new middle, for
 * this person only.
 */
export function photoMoved({ w, h }: Pick<Picture, 'w' | 'h'>, { box, crop }: ImageItem, dx: number, dy: number): { x: number; y: number } {
  const middle = (at: number, seen: number, by: number, all: number) =>
    +(between(seen / 2, at + seen / 2 - by, all - seen / 2) / all).toFixed(4)
  return { x: middle(crop.x, crop.w, (dx * crop.w) / box.w, w), y: middle(crop.y, crop.h, (dy * crop.h) / box.h, h) }
}

/** The change that moves a part by so much. It stays inside the piece, words inside its safe edge. */
export function moved(panel: Panel, page: Page, change: Change = {}, dx: number, dy: number): Change {
  const { frame, item, free } = panel, safe = item.kind === 'text' ? SAFE[page.kind] : 0
  const inside = (by: number, at: number, size: number, all: number) =>
    between(Math.min(0, safe - at), by, Math.max(0, all - safe - at - size))
  return {
    ...change,
    dx: +((change.dx ?? 0) + (free.side ? inside(dx, frame.x, frame.w, page.w) : 0)).toFixed(3),
    dy: +((change.dy ?? 0) + (free.top ? inside(dy, frame.y, frame.h, page.h) : 0)).toFixed(3),
  }
}
