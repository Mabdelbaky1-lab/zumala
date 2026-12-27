// The pieces of the chosen person: the letter with card and greeting below it, or one piece as large as it can be.
import {
  cardsZip, FILE_NAMES, fileName, greetingFiles, greetingsZip, nameOf, pagePdf, type Design, type Job, type Page, type Person,
} from '../../lib/index.ts'
import type { Tab } from '../contract.ts'
import { h, words, type Inside } from '../dom.ts'
import { OPEN } from '../open.ts'
import type { Bench } from './bench.ts'
import { grips, sideOf, type Piece } from './grip.ts'
import { cutLine, ringsOn } from './over.ts'
import { matIn, placeOf, threeIn, within, type Screen, type Size } from './room.ts'
import type { Made } from './saving.ts'

/** What a screen reader says instead of the picture. */
export function spokenOf({ store }: Bench, { design: { kind, part, code }, page }: Piece, person: Person): string {
  const { pictureOf, slips } = words(), name = nameOf(person, store.view.lang), hasCode = page.items.some(({ kind }) => kind === 'code')
  return kind === 'greeting' ? pictureOf.greeting(slips.greeting.occasions[store.coming().day], name)
    : part === 'back' ? !hasCode ? pictureOf.back : code === 'web' ? pictureOf.backWeb : pictureOf.backContact(name)
    : kind === 'certificate' ? OPEN.certificate ? pictureOf.certificate(name) : ''
    : pictureOf[kind === 'signature' ? 'signature' : 'front'](name)
}

/** One painted piece, with the circles around what is wrong on it. */
function art(bench: Bench, piece: Piece, person: Person, width: number, open?: () => void): HTMLElement {
  const { page } = piece
  return h('div', { class: `d-art d-${page.kind}${open ? ' d-opens' : ''}`, onclick: open },
    bench.easel(page, width, spokenOf(bench, piece, person)),
    h('div', { class: 'd-over' }, ...ringsOn(page, width / page.w, bench.store.problems(), person.id)))
}

/** A large piece whose parts can be chosen and pulled. edge: how much of what is cut away is seen, in mm. */
function workpiece(bench: Bench, piece: Piece, person: Person, width: number, edge = 0): HTMLElement {
  const { store } = bench, { design, page } = piece, scale = width / page.w
  return h('div', { class: `d-art d-${page.kind}` },
    bench.easel(page, width, spokenOf(bench, piece, person), edge),
    edge > 0 && cutLine(page, scale, edge),
    h('div', { class: 'd-over d-hold', style: `inset: ${edge * scale}px`, 'data-side': sideOf(design) },
      ...grips(store, piece, scale), ...(store.view.part ? [] : ringsOn(page, scale, store.problems(), person.id))))
}

/** The pieces of this person, as a small dictionary. The greeting has the shape that the office has chosen. */
export function piecesOf({ store }: Bench, person: Person) {
  const all = store.pages(person), { shape } = store.doc.settings.greeting
  const find = (kind: Design['kind'], part?: Design['part']): Piece | undefined =>
    all.find(({ design }) => design.kind === kind && (!part || design.part === part))
  return {
    front: find('card', 'front')!, back: find('card', 'back')!, greeting: find('greeting', shape)!, certificate: find('certificate'),
  }
}

/** Card and greeting below the letter. place: what the letter has left. */
export function three(bench: Bench, person: Person, screen: Screen, place: Size): HTMLElement {
  const { store } = bench, t = words(), { front, back, greeting } = piecesOf(bench, person)
  const size = threeIn(screen, place, front.page, greeting.page)
  const figure = (piece: Piece, width: number, name: string, tab?: Tab): HTMLElement => {
    const open = tab && (() => store.show({ tab }))
    return h('figure', { class: `d-piece d-the-${piece.design.part}` },
      art(bench, piece, person, Math.floor(width), open),
      h('figcaption', {}, h('b', {}, name), open &&
        h('button', { class: 'link', 'data-key': `open-${tab}`, 'aria-label': t.slips.part.change(name), onclick: open }, t.change)))
  }
  return h('div', { class: 'd-three' },
    figure(front, size.card.w, t.captions.card, 'card'), figure(back, size.card.w, t.captions.back),
    figure(greeting, size.greeting.w, t.captions.greeting(t.slips.greeting.occasions[store.coming().day]), 'greeting'))
}

const button = (key: string, label: string, act: () => void): HTMLElement =>
  h('button', { class: 'button lean', 'data-key': key, onclick: act }, label)

/** One piece, and below it its size and what can be saved. */
export function large(bench: Bench, person: Person, screen: Screen, stage: Size): Inside[] {
  const { store, saver } = bench, { tab, part } = store.view, { front, back, greeting, certificate } = piecesOf(bench, person)
  const room = placeOf(screen, stage, { w: innerWidth, h: innerHeight }, !!part)
  if (tab === 'card') return onMat(bench, person, screen, room, part ? [part.page === 'back' ? back : front] : [front, back])
  const piece = tab === 'greeting' ? greeting : certificate
  if (!piece) return []
  const foot = (tab === 'greeting' ? greetingFoot : certificateFoot)(bench, person, piece.page)
  return [h('div', { class: 'd-large' }, workpiece(bench, piece, person, Math.floor(within(room, piece.page).w))), saver.foot(...foot)]
}

/** Front and back on a cutting mat. For a print shop with the edge that is cut away, for a card printer in the exact size. */
function onMat(bench: Bench, person: Person, screen: Screen, room: Size, sides: Piece[]): Inside[] {
  const { store, saver } = bench, { people, settings: { card: { exact } } } = store.doc, t = words().slips.card, { page } = sides[0]!
  const { mm, beside } = matIn(screen, room, page, sides.length === 1 ? 1 : 2), edge = exact ? 0 : page.bleed
  const figure = (side: Piece): HTMLElement => h('figure', { class: 'd-side' },
    workpiece(bench, side, person, page.w * mm, edge),
    sides.length > 1 && h('figcaption', {}, h('b', {}, side.design.part === 'back' ? t.back : t.front)))
  const [w, high] = [page.w, page.h].map(length => Math.round(length * 10) / 10) as [number, number]
  const both = async (job: Job): Promise<Made> =>
    ({ name: `${fileName(nameOf(person, job.language))}.zip`, data: await cardsZip({ ...job, people: [person] }) })
  const all = async (job: Job): Promise<Made> => ({ name: `${FILE_NAMES[job.language].cards}.zip`, data: await cardsZip(job) })
  return [
    h('div', { class: `d-mat${beside ? '' : ' d-pile'}${exact ? ' d-exact' : ''}`, style: `--mm: ${mm}px` }, ...sides.map(figure)),
    saver.foot(
      h('span', {}, `${t.size(w, high)}${exact ? '' : `. ${t.cut}`}`),
      sides.length > 1 && button('save', t.save, () => void saver.save(both)),
      sides.length > 1 && people.length > 1 && button('save-all', t.saveAll(people.length), () => void saver.save(all))),
  ]
}

function greetingFoot({ store, saver }: Bench, person: Person, page: Page): Inside[] {
  const t = words(), { part } = store.view, { people, settings: { greeting: { shape } } } = store.doc
  // The first file of one person is the picture that is seen here: the same page and the same name as in the download for all.
  const one = async (job: Job): Promise<Made> => (await greetingFiles({ ...job, people: [person] }, shape).next()).value!
  const each = async (job: Job): Promise<Made> =>
    ({ name: `${t.sheets.handout.greetings.f(t.slips.greeting.occasions[store.coming().day])}.zip`, data: await greetingsZip(job, shape) })
  return [
    h('span', {}, t.slips.greeting.size(page.w, page.h)),
    !part && button('save', t.slips.greeting.save, () => void saver.save(one)),
    !part && people.length > 1 && button('save-all', t.slips.greeting.saveAll(people.length), () => void saver.save(each)),
  ]
}

function certificateFoot({ store, saver }: Bench, person: Person, page: Page): Inside[] {
  const t = OPEN.certificate ? words().slips.certificate : undefined
  const pdf = async (job: Job): Promise<Made> => {
    const title = fileName(nameOf(person, job.language), `, ${FILE_NAMES[job.language].certificate}`)
    return { name: `${title}.pdf`, data: await pagePdf(page, store.pictures, title) }
  }
  return t ? [h('span', {}, t.size), !store.view.part && button('save', t.save, () => void saver.save(pdf))] : []
}
