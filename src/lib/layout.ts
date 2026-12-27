// layout(design, details, kit) -> Page. Same input, same numbers. Every decision about place and size is made here, once.
import { linesOn, logoOn, type Colour } from './colour.ts'
import { addressIn, contactInCode } from './contact.ts'
import { holds, type Design, type Kind, type Layer, type Phrase, type Rim, type Words } from './design.ts'
import { marksFor, strip } from './draw.ts'
import { groupBy } from './groups.ts'
import { linkFor } from './html.ts'
import {
  FINEST, SAFE, shapeOf, SMALLEST, type Box, type ImageItem, type Item, type Mark, type Page, type ShapeItem, type TextItem,
} from './page.ts'
import { versionFor, type Detail, type Details, type Version } from './person.ts'
import { SPOT } from './picture.ts'
import { qr } from './qr.ts'
import { drop, lift, roomAt } from './scene.ts'
import { groundOf, legible } from './seen.ts'
import { anchor, dirOf, hangs, hasArabic, wrap } from './text.ts'
import { FACES } from './type.ts'

/**
 * middle: the face, from 0 to 1. zoom: 1 is as much of the photo as the frame can show. pale: a logo that nobody could see on a
 * light ground.
 */
export type Picture = { w: number; h: number; middle?: { x: number; y: number }; zoom?: number; pale?: boolean }

/**
 * Everything the layout asks from the world outside. In the page: a canvas and loaded pictures. In tests: a paper ruler. All in
 * em, so one measure serves every size.
 */
export interface Kit {
  width(text: string, family: string, weight: number): number
  // Above and below the baseline: the font's own numbers
  rise(family: string, weight: number): { up: number; down: number }
  // The same for the ink of these words; left and right: how far it reaches out of the width
  ink(text: string, family: string, weight: number): { up: number; down: number; left: number; right: number }
  // ink: the size of the picture in one colour
  picture(name: string, ink?: string): Picture | undefined
}

const BLEED = 3          // mm that are printed around a card and cut away
const DOT = 25.4 / 300   // mm, one dot of a 300 dpi printer. Two dots of a 600 dpi printer.
const READABLE = 20      // px in a greeting: a phone shows it at about a third, and 7 px is the least that eyes forgive
// The smallest name that is easy to read: 2.6 mm (7.4 points) and 22 px in English. Arabic gets the factor of the type table
const NAME: Partial<Record<Kind, number>> = { card: 2.6, greeting: 22 }
const HANGS = 0.3        // of the size: so far letters hang below their line
const ROUNDING = 1e-6

/**
 * was: as designed. now: for this person. moved: how far it went down because of what stands above it. gap: what it keeps free
 * above itself. onGround: suits a drawing or a logo to another ground than the one that it was designed for.
 */
type Placed = {
  layer: Layer
  was: Box
  now: Box
  items: Item[]
  moved: number
  gap: number
  photo?: Picture
  onGround?: (ground: string) => void
}
/** What every layer of a page may need to know. */
type Context = {
  design: Design
  version: Version
  who: Details
  all: Partial<Record<Detail | Phrase, string>>
  kit: Kit
  mail: boolean
  bleed: number
  paint: (colour: Colour) => string
}

/** On a page in one language these appear in the other one before they are missing: the office, its address, and the person who signs. */
const ALWAYS_NAMED = [['office', 'mark'], ['address'], ['signer', 'signerTitle']] as const

export function layout(design: Design, who: Details, kit: Kit): Page {
  const { kind, w, h, layers } = design, mail = kind === 'signature', px = mail || kind === 'greeting', bleed = px ? 0 : BLEED
  // The back of a card names the office and nobody else
  const version = versionFor(design.part === 'back' ? { nameAr: who.officeAr, nameEn: who.officeEn } : who, design.version)
  const all = { ...design.texts, ...who }
  if (version !== 'both') for (const names of ALWAYS_NAMED) {
    const [here, there] = version === 'ar' ? ['Ar', 'En'] as const : ['En', 'Ar'] as const
    if (!all[`${names[0]!}${here}`]) for (const name of names) all[`${name}${here}`] = all[`${name}${there}`]
  }
  for (const from of ['photo', 'logo'] as const) // a name without a picture is no photo, and one that is switched off is none either
    if (all[from] && !(kit.picture(all[from]) && layers.some(layer => layer.kind === 'picture' && layer.from === from && !layer.hidden))) {
      all[from] = ''
    }
  if (layers.some(({ id, hidden }) => id === 'number' && hidden)) all.number = '' // so the words beside it do not stand there alone

  const context: Context = {
    design, version, who, all, kit, mail, bleed,
    paint: colour => (colour.startsWith('#') ? colour : design.colours[colour as keyof typeof design.colours]),
  }
  const placed = layers.filter(layer => holds(layer.when, version, detail => !!all[detail as Detail])).map((layer): Placed => {
    const was = layer.box, one: Placed = { layer, was, now: { ...was }, items: [], moved: 0, gap: Infinity }
    if (!layer.hidden) one.items = fillIn(one, context)
    return one
  })
  if (mail) {
    for (const p of placed) if (separates(p) && !placed.some(({ was, items }) => items.length && was.y >= end(p.was))) p.items = []
    settle(placed, true)
  } else for (const [name, stack] of groupBy(placed.filter(p => p.layer.stack), p => p.layer.stack!)) {
    closeUp(stack, design.stacks?.[name] ?? 'top')
  }

  const items = placed.flatMap(p => p.items)
  const page: Page = { kind, unit: px ? 'px' : 'mm', w, h: mail ? Math.max(0, ...items.map(({ box }) => end(box))) : h, bleed, items }
  // Back to front, so quiet lines are quiet again before the words on them are checked
  if (design.byHand) for (const { items, onGround } of placed) for (const item of items) {
    if (item.kind === 'text') {
      const color = legible(page, item)
      if (color !== item.color) Object.assign(item, { wish: item.color, color })
    }
    onGround?.(groundOf(page, item))
  }
  return page
}

const isField = (word: Words[number]): word is { field: Detail | Phrase } => typeof word !== 'string'

/** Fills in the details. Without any of them nothing is written, so "Ext." never stands there alone. */
function fill(words: Words, all: Partial<Record<Detail | Phrase, string>>): string {
  const details = words.filter(isField)
  if (details.length && !details.some(({ field }) => all[field])) return ''
  return words.map(word => (isField(word) ? all[word.field] ?? '' : word)).join('').replace(/ {2,}/g, ' ').trim()
}

function fillIn(placed: Placed, context: Context): Item[] {
  const { layer, now } = placed, { design, all, mail, paint } = context
  switch (layer.kind) {
    case 'shape':
      return [...rimOf(layer, now, paint), {
        kind: 'shape',
        id: layer.id,
        box: now,
        fill: paint(layer.fill),
        ...(layer.to && { to: paint(layer.to) }),
        radius: layer.radius ?? 0,
      }]
    case 'picture': return setPicture(placed, context)
    case 'code': {
      const { who } = context, lang = versionFor(who, design.version) === 'ar' ? 'ar' : 'en'
      const text = layer.holds === 'contact' ? contactInCode(who, lang) : addressIn(fill(layer.holds, all))
      return text ? [...rimOf(layer, now, paint), ...setCode(layer, text, now, context)] : []
    }
    case 'text': {
      const text = fill(layer.words, all)
      return text ? [setText(layer, text, now, context)] : []
    }
    case 'outline': {
      const { view, radius = 0, opacity = 1 } = layer, kx = now.w / view.w, ky = now.h / view.h
      return [drawing(layer.id, now, radius, opacity, () => layer.marks.map(({ d, fill, line, width = 1, round }): Mark => ({
        d: moveOutline(d, now.x, now.y, kx, ky),
        ...(fill && { fill: paint(fill) }),
        ...(line && { line: paint(line), width: width * Math.min(kx, ky) }),
        ...(round && { round }),
      })))]
    }
    case 'drawing': {
      const of = layer.of ? fill(layer.of, all) : ''
      let colours = layer.colors?.map(paint)
      if (layer.of && !of) return []
      if (layer.draw === 'strip') return strip(of, now, colours ?? []).map(cell => ({ kind: 'shape', id: layer.id, radius: 0, ...cell }))
      if (mail) return [] // a mail has no drawings
      const [wish] = colours ?? []
      if (wish && layer.draw === 'lines') placed.onGround = ground => { colours = [linesOn(ground, wish)] }
      if (wish && layer.draw === 'sign') placed.onGround = ground => { colours = [wish, ground] }
      return [drawing(layer.id, now, layer.radius ?? 0, 1, () => marksFor(layer, now, of, colours, design.colours, design.day))]
    }
  }
}

function rimOf({ id, rim, ...layer }: Layer & { rim?: Rim }, { x, y, w, h }: Box, paint: Context['paint']): ShapeItem[] {
  if (!rim) return []
  const { by, fill } = rim, radius = ('radius' in layer ? layer.radius ?? 0 : 0) + by
  return [{ kind: 'shape', id, box: { x: x - by, y: y - by, w: w + 2 * by, h: h + 2 * by }, fill: paint(fill), radius }]
}

/** The outlines are made when somebody asks for them, and then kept. */
function drawing(id: string, box: Box, radius: number, opacity: number, make: () => Mark[]): Item {
  let made: Mark[] | undefined
  return { kind: 'drawing', id, box, radius, opacity, get marks() { return (made ??= make()) } }
}
const moveOutline = (d: string, x: number, y: number, kx: number, ky: number): string => {
  let across = false
  return d.replace(/-?[\d.]+/g, n => String(+((across = !across) ? x + Number(n) * kx : y + Number(n) * ky).toFixed(4)))
}

// ---- pictures and codes

function setPicture(placed: Placed, { design, version, all, kit, mail, paint }: Context): Item[] {
  const layer = placed.layer as Layer & { kind: 'picture' }, { was, now } = placed, src = all[layer.from]
  if (!src) return []
  const plate = design.plate && layer.from === 'logo' && !!layer.ink, colour = layer.picked ?? (plate ? undefined : layer.ink)
  const wish = colour && paint(colour)
  // A white logo, made for dark grounds, takes the colour of the office on light ones
  const first = kit.picture(src, wish), ink = first?.pale && !wish ? design.colours.brandText : wish
  const picture = ink === wish ? first : kit.picture(src, ink)
  if (!picture) return []
  const [name, other] = layer.from === 'photo' ? [all.nameAr, all.nameEn] : [all.officeAr, all.officeEn]
  const alt = (version === 'en' ? other || name : name || other) ?? ''
  const image = {
    kind: 'image' as const,
    id: layer.id,
    src,
    ...(ink && { ink }),
    full: { w: picture.w, h: picture.h },
    radius: layer.radius ?? 0,
    alt,
  }
  if (!layer.whole) {
    placed.photo = picture
    return [...rimOf(layer, now, paint), { ...image, box: now, crop: cover(picture, now) }]
  }
  // A logo is never cropped: its frame shrinks to the shape of the picture.
  const air = plate ? was.h * 0.12 : 0, whole = mail ? Math.round : (n: number) => n
  const k = Math.min((was.w - 2 * air) / picture.w, (was.h - 2 * air) / picture.h)
  const w = whole(picture.w * k) || 1
  const h = whole(picture.h * k) || 1
  const side = layer.whole === 'center' ? 0.5 : (layer.whole === 'start') === (version !== 'en') ? 1 : 0
  Object.assign(now, { x: whole(was.x + (was.w - w - 2 * air) * side) + air, y: whole(was.y + (was.h - h) / 2), w, h })
  const item: ImageItem = { ...image, box: now, crop: { x: 0, y: 0, w: picture.w, h: picture.h } }
  if (ink) placed.onGround = ground => {
    item.ink = logoOn(ground, ink)
    kit.picture(src, item.ink) // so the page for everyone knows that it has to bring this colour along
  }
  return plate
    ? [
      {
        kind: 'shape',
        id: layer.id,
        box: { x: now.x - air, y: now.y - air, w: w + 2 * air, h: h + 2 * air },
        fill: '#ffffff',
        radius: air,
      },
      item,
    ]
    : [item]
}

/** The part of a photo that fills the frame. Faces are in the upper half, so only a fifth of what is cut goes at the top. */
function cover({ w, h, middle, zoom = 1 }: Picture, frame: Box): Box {
  const k = Math.min(w / frame.w, h / frame.h) / Math.max(1, zoom), seen = { w: frame.w * k, h: frame.h * k }
  const inside = (wish: number, most: number) => Math.min(Math.max(0, wish), most)
  return {
    x: middle ? inside(w * middle.x - seen.w / 2, w - seen.w) : (w - seen.w) / 2,
    y: middle ? inside(h * middle.y - seen.h / 2, h - seen.h) : (h - seen.h) * 0.2,
    ...seen,
  }
}

/**
 * Every square is a whole number of printer dots and starts on one. Painters never have to round. A code can be read when 15 % of it
 * are damaged. When that would make its squares too fine for paper, as with a very long name, larger ones with 7 % are the better choice.
 */
function setCode(layer: Layer & { kind: 'code' }, text: string, box: Box, { bleed, paint }: Context): Item[] {
  const dot = bleed ? DOT : 1, across = (cells: boolean[][]) => cells.length + 8 // 4 empty squares on each side
  const stepOf = (cells: boolean[][]) => Math.max(1, Math.floor(box.w / across(cells) / dot + ROUNDING)) * dot
  const strong = qr(text)
  if (!strong) return [] // more than any code can hold
  const cells = !bleed || stepOf(strong) >= FINEST ? strong : qr(text, 'L')!
  const step = stepOf(cells), size = across(cells) * step
  const onDot = (n: number) => Math.round((n + bleed) / dot) * dot - bleed
  Object.assign(box, { x: onDot(box.x + (box.w - size) / 2), y: onDot(box.y + (box.h - size) / 2), w: size, h: size })
  return [{ kind: 'code', id: layer.id, box, cells, step, color: paint(layer.color) }]
}

// ---- words

/**
 * In a signature a long text takes more lines and the box grows; only a word that is wider than the box gets smaller,
 * because in a mail it would push the whole table apart. Everywhere else the box is fixed, so the text gets smaller. A name
 * has a limit of its own, because it must be easy to read; other words have the limit of the look. Below it the text is
 * reported as too long, but it goes on getting smaller, so it never runs into its neighbours.
 */
function setText(layer: Layer & { kind: 'text' }, filled: string, box: Box, { design, who, kit, mail, bleed, paint }: Context): TextItem {
  const { align = 'start', stand = 'top', oneLine = false } = layer, dir = dirOf(filled), text = anchor(filled, dir)
  const {
    family, weight, scale, lead: leadOf, centre, climbs = false, gap = ' ',
  } = FACES[layer.face === 'poster' ? design.letters ?? 'poster' : layer.face][dir === 'rtl' ? 'ar' : 'en']
  const held = mail ? 0 : findRoom(layer, box, design)

  const spacing = mail || hasArabic(text) ? 0 : layer.spacing ?? 0 // spacing tears Arabic letters apart
  const spaced = (line: string) => line.replaceAll(' ', gap)
  const width = (line: string) => kit.width(spaced(line), family, weight) + spacing * ([...spaced(line)].length - 1)
  // The first letter of a name has a long arm: a large word in the middle stands there with its real ink
  const inkOf = (line: string) => kit.ink(spaced(line), family, weight), byInk = !mail && align === 'center' && stand === 'middle'
  const em = (line: string) => (byInk ? width(line) + inkOf(line).left + inkOf(line).right : width(line))
  const room = mail ? box.w * 0.97 : box.w // mail programs measure with their own fonts, so a little stays free
  const full = mail ? Math.round(layer.size * scale) : layer.size * scale
  const isName = layer.words.some(word => isField(word) && /^(name|first|rest)(Ar|En)$/.test(word.field))
  const readable = isName ? (NAME[design.kind] ?? 0) * scale : 0

  let size = full, lines: string[] = []
  const breakLines = (now: number) => { size = now; lines = wrap(text, line => em(line) * size, room, !mail) }
  breakLines(full)
  const downTo = typeof oneLine === 'number' ? full * oneLine : Math.max(full * 0.66, readable * 1.15)
  // Rather a little smaller than broken, but not when a name gets hard to read
  if (oneLine && lines.length > 1 && room / em(text) >= downTo) breakLines(mail ? Math.floor((room / em(text)) * 2) / 2 : room / em(text))

  const lead = mail ? Math.round(full * leadOf) : 0
  /** Written lines never reach into each other. */
  const step = () => (climbs ? Math.max(leadOf, ...lines.slice(1).map((line, i) => inkOf(lines[i]!).down + inkOf(line).up + 0.05)) : leadOf)
  /** Large words are fitted by their real ink. In a block at the top that had to shrink, what hangs below the last line counts too. */
  const reach = () => {
    if (!mail && (climbs || stand === 'middle')) return { up: inkOf(lines[0]!).up, down: inkOf(lines.at(-1)!).down }
    return { up: 1, down: !mail && stand === 'top' && size < full && lines.length > 1 ? inkOf(lines.at(-1)!).down : 0 }
  }
  /** Made for one line and in need of more: the block keeps clear of what stands above and below. */
  const air = () => (oneLine && stand === 'middle' && lines.length > 1 ? 0.36 : 0)
  const fits = () =>
    lines.every(line => em(line) * size <= room + ROUNDING)
      && (mail || ((lines.length - 1) * step() + reach().up + reach().down + air()) * size <= box.h + ROUNDING)
  const least = mail ? full * 0.6 : Math.min(full, readable || Math.max((layer.min ?? 0.6) * full, bleed ? SMALLEST.mm : READABLE))
  const end = mail ? full / 6 : Math.min(full, SMALLEST[bleed ? 'mm' : 'px'])
  while (!fits() && size > end) {
    breakLines(mail ? size - 0.5 : size > least ? Math.max(least, size - full / 60) : Math.max(end, size * 0.97))
  }
  if (hangs(lines)) { // rather smaller letters than a line that ends with «بن» or «في»
    const [wasSize, wasLines] = [size, lines], lowest = isName && !mail ? least : Math.max(least, size * 0.85)
    while (hangs(lines) && size > lowest) breakLines(mail ? size - 0.5 : Math.max(lowest, size * 0.985))
    if (hangs(lines)) [size, lines] = [wasSize, wasLines]
  }

  const fit = !fits() || size < least - ROUNDING ? 'too long' : size === full ? 'as designed' : 'smaller'
  const down = lead || step() * size, steps = (lines.length - 1) * down
  let first: number // the baseline of the first line
  if (mail) { // mail programs put the letters into the middle of the line and round to whole pixels, so we do the same
    const { up, down: below } = kit.rise(family, weight), above = Math.round(up * size)
    box.h = lines.length * lead
    first = box.y + Math.floor((lead - above - Math.round(below * size)) / 2) + above
  } else if (stand === 'middle') {
    // A calm line stands on the middle of its letters, a climbing one on the middle of its ink, and neither leaves its place
    const { up, down: below } = reach(), middle = box.y + (box.h - steps) / 2 + (climbs ? (up - below) / 2 : centre) * size
    first = Math.max(box.y + up * size, Math.min(middle, box.y + box.h - steps - below * size))
  // bottom: the last baseline lies on the edge. top: the first one lies one English size below it, the same line in both
  // languages, unless the last one needs that room.
  } else first = stand === 'bottom' ? box.y + box.h - steps : Math.min(box.y + layer.size, box.y + box.h - steps - reach().down * size)

  // A box that the lower edge held back leaves the rest of the way to its letters, as far as they are free of that edge
  // themselves
  if (held > 0) {
    const on = Math.min(held, design.h - SAFE[design.kind] - first - steps - reach().down * size)
    if (on > 0) { first += on; box.y += on; box.h -= on }
  }
  if (layer.grows) box.h = Math.min(box.h, first - box.y + steps + HANGS * size)

  // The letters decide about their order, the field about the side: "IT Support" in the Arabic column stands where the Arabic title would.
  const field = layer.words.find(isField)?.field ?? '', begins = field.endsWith('Ar') ? 'rtl' : field.endsWith('En') ? 'ltr' : dir
  const side = align === 'center' ? 'center' : (align === 'start') === (begins === 'rtl') ? 'right' : 'left'
  const only = layer.words.length === 1 && isField(layer.words[0]!) ? layer.words[0].field : ''
  const link = layer.link ? linkFor(who[layer.link] ?? '') : linkFor(text, /^(mobile|phone|officePhone)$/.test(only))
  return {
    kind: 'text',
    id: layer.id,
    box,
    font: family,
    weight,
    size,
    full,
    lead: down,
    color: paint(layer.color),
    spacing,
    align: side,
    ...(link && { link }),
    fields: layer.words.filter(isField).map(word => word.field),
    fit,
    lines: lines.map((line, i) => {
      const w = width(line) * size, free = box.w - w
      return {
        text: spaced(line),
        dir, w,
        base: first + i * down,
        x: side === 'left' ? box.x
          : side === 'right' ? box.x + free
          : byInk ? box.x + (box.w - em(line) * size) / 2 + inkOf(line).left * size
          : box.x + free / 2,
      }
    }),
  }
}

/**
 * Words in the picture of a day go where the picture has room, and are never wider than that. No word leaves the safe area.
 * Gives how far the lower edge of it held the box back.
 */
function findRoom(layer: Layer & { kind: 'text' }, box: Box, { kind, day, w, h }: Design): number {
  const shape = shapeOf({ w, h })
  if (layer.sky === 'picture' && day) box.y += SPOT[day][shape] * w
  if (layer.sky === 'scene' && day) {
    const tall = shape === 'upright'
    box.y += lift(day, tall) * w
    const most = roomAt(day, tall, (box.y + box.h / 2 - drop(w, h)) / w) * w
    if (box.w > most) { box.x += (box.w - most) / 2; box.w = most }
  }
  const safe = SAFE[kind]
  box.w = Math.min(box.w, w - 2 * safe)
  box.h = Math.min(box.h, h - 2 * safe)
  box.x = Math.min(Math.max(box.x, safe), w - safe - box.w)
  const wish = Math.max(box.y, safe)
  box.y = Math.min(wish, h - safe - box.h)
  return wish - box.y
}

// ---- making room and closing gaps

const end = (box: Box): number => box.y + box.h
const stretches = ({ layer }: Placed): boolean => (layer.kind === 'shape' || layer.kind === 'picture') && !!layer.stretch
/** A thin line between two parts of a mail. It goes when nothing is left below it. */
const separates = ({ layer }: Placed): boolean => layer.kind === 'shape' && !layer.stretch

/**
 * Every layer keeps its designed distance to what stands above it. An empty layer gives its place to the next one, and of
 * the two gaps around it the larger one stays. What was designed side by side stays side by side, so the two languages
 * never get out of step. In a signature (grows) long texts push down what is below them; on a card only gaps are closed, also the
 * one below a text that takes only the height it needs.
 */
function settle(placed: Placed[], grows: boolean): void {
  const beside = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w
  const over = (a: Placed, b: Placed) => end(a.was) <= b.was.y + ROUNDING && beside(a.was, b.was)
  const isOn = (a: Placed, plate: Placed) => a.was.y >= plate.was.y && end(a.was) <= end(plate.was)
  const order = placed.filter(p => !stretches(p)).sort((a, b) => a.was.y - b.was.y)
  const plates = placed.filter(p => stretches(p) && p.items.length).sort((a, b) => end(a.was) - end(b.was)), waiting = [...plates]

  const wanted = (p: Placed): number => {
    // Only the nearest ones
    const above = [...order, ...plates].filter(q => over(q, p))
    const next = above.filter(q => !above.some(r => over(q, r) || (stretches(r) && !stretches(q) && isOn(q, r))))
    let by = next.length ? -Infinity : 0
    for (const q of next) {
      const own = p.was.y - end(q.was), empty = !q.items.length
      const ownHeight = grows || (q.layer.kind === 'text' && q.layer.grows)
      const down = empty ? q.was.y + q.moved + Math.max(0, own - q.gap) - p.was.y : ownHeight ? end(q.now) - end(q.was) : q.moved
      if (down > by) [by, p.gap] = [down, empty ? Math.max(own, q.gap) : own]
    }
    return by
  }
  /** A name plate grows and shrinks with what stands on it. A photo that stretches shows more, it is never pulled out of shape. */
  const stretch = (plate: Placed): void => {
    const on = order.filter(q => isOn(q, plate)), last = on.filter(q => q.items.length && !on.some(r => r.items.length && over(q, r)))
    const lowest = Math.max(...on.map(q => end(q.was))), lastRow = Math.max(...on.filter(q => end(q.was) === lowest).map(q => q.was.y))
    /**
     * A column that was designed down to the last row keeps its own distance to the edge. Anything higher up only has to fit on
     * the plate.
     */
    const free = (q: Placed) => {
      const foot = Math.max(end(q.was), ...on.filter(r => over(q, r)).map(r => end(r.was)))
      return end(plate.was) - (foot > lastRow ? foot : lowest)
    }
    if (last.length) plate.now.h = Math.max(...last.map(q => end(q.now) + free(q))) - plate.now.y
    const [item] = plate.items
    if (item?.kind === 'image' && plate.photo) item.crop = cover(plate.photo, plate.now)
  }

  for (const y of [...new Set(order.map(p => p.was.y)), Infinity]) {
    while (waiting.length && end(waiting[0]!.was) <= y) stretch(waiting.shift()!)
    const row = order.filter(p => p.was.y === y), by = Math.max(...row.map(wanted))
    for (const p of row) move(p, by)
  }
}

/** On a page of a fixed size a stack gets shorter when a line is missing. The free space goes below, above, or both. */
function closeUp(stack: Placed[], stays: 'top' | 'middle' | 'bottom'): void {
  settle(stack, false)
  const free = Math.max(...stack.map(p => end(p.was))) - Math.max(0, ...stack.filter(p => p.items.length).map(p => end(p.was) + p.moved))
  if (stays !== 'top') for (const p of stack) move(p, stays === 'middle' ? free / 2 : free)
}

function move(p: Placed, by: number): void {
  p.moved += by
  p.now.y += by
  for (const item of p.items) {
    if (item.box !== p.now) item.box.y += by
    if (item.kind === 'text') for (const line of item.lines) line.base += by
  }
}
