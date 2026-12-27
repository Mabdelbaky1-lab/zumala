// A list comes in: it is pasted, dropped or chosen, looked at column by column, and taken. Then the photos. All of it stands on the
// paper, which is wide meanwhile, and the desk shows what becomes of it.
import {
  designsOf, homeOf, isProject, mainSheet, openList, openProject, openText, pagesOf, readColumns, SAMPLE_PEOPLE, takeOver, tidied,
  tidyCount, webFrom, type List, type Office, type Person,
} from '../../lib/index.ts'
import type { Store } from '../contract.ts'
import { both, escape, fill, h, icon, ltr, note, other, paint, ROOMY, words, type Inside } from '../dom.ts'
import { chosenAs, columnsStep, comingOf, kindMenu, type ColumnActs, type ColumnView, type Coming } from './columns-step.ts'
import { listAmong, LISTS, pathOf, PHOTOS } from './files-in.ts'
import { isImage, noPhotos, photosStep, takePhotos, type PhotosView } from './photo-step.ts'
import { hasOwn, ownOf } from '../store.ts'
import { readingsStep, samplesOf, type Way } from './readings.ts'
import { troubleOf, type Trouble } from './trouble.ts'
import { askBeforeLeaving } from '../way-back.ts'

type Step =
  | { at: 'paste'; typed: string }
  | { at: 'readings'; file: string; ways: Way[]; chosen: number }
  | { at: 'columns'; coming: Coming; view: ColumnView }
  | { at: 'photos'; view: PhotosView }

export type BringActs = {
  choose(accept: string, many: boolean, take: (files: File[]) => void): void
  /** A file cannot be read. The list stays as it was. */
  trouble(what: Trouble): void
  /** "No list yet? Type the first name." */
  typeFirst(): void
  draw(): void
}
export type Bring = {
  start(how: 'paste' | 'file' | 'photos' | 'saved'): void
  receive(files: File[], only?: 'saved'): Promise<void>
  receiveText(text: string): Promise<void>
  /** What stands on the paper below the name of the page. */
  inside(): Inside[]
  beside(desk: HTMLElement): void
  /** Somebody has left. A list that was not taken in can still be brought back, as long as the message stands there. */
  leave(): void
}

const isMac = /Mac/.test(navigator.platform), isTouch = (): boolean => matchMedia('(pointer: coarse)').matches

export function mountBring(store: Store, act: BringActs): Bring {
  let step: Step = { at: 'paste', typed: '' }
  const place = h('div', { class: 'f-bring' }), side = h('div', { class: 'f-side' })

  /** Shows a step. The focus goes to its heading, or to the place for the list. */
  function go(next: Step): void {
    step = next
    store.show({ paper: 'bring' })
    act.draw()
    scrollTo(0, 0)
    const first = step.at === 'paste' && !isTouch() ? '.f-catch' : 'h2'
    place.querySelector<HTMLElement>(first)?.focus({ preventScroll: true })
  }
  const back = (): void => store.show({ paper: 'list', place: 'list' })

  // ---- the way in

  function start(how: 'paste' | 'file' | 'photos' | 'saved'): void {
    if (how === 'paste') go({ at: 'paste', typed: '' })
    else if (how === 'photos') go({ at: 'photos', view: noPhotos() })
    else act.choose(how === 'file' ? LISTS : '', how === 'file', files => void receive(files, how === 'saved' ? 'saved' : undefined))
  }

  async function receive(files: File[], only?: 'saved'): Promise<void> {
    const photos = files.filter(isImage), file = only ? files[0] : listAmong(files, photos), used = file ? [file] : photos
    const unused = files.filter(one => !used.includes(one)).map(pathOf)
    // The list first, because the photos look for their people in it
    if (!file) await givePhotos(photos)
    else await receiveList(file, only)
    if (unused.length) note(both(t => t.notes.unused(`\u2068${unused.slice(0, 3).join(', ')}${unused.length > 3 ? ' …' : ''}\u2069`, !!file)))
  }
  async function receiveList(file: File, only?: 'saved'): Promise<void> {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer())
      if (only || isProject(bytes)) {
        const { project, pictures } = await openProject(bytes)
        await store.open(project, pictures)
        store.show({ tab: 'all', place: 'list' })
        note(both(t => t.notes.restored), { label: both(t => t.undo), act: () => store.undo() })
      } else await take(await openList(bytes), file.name)
    } catch (error) { act.trouble(troubleOf(error, file.name)) }
  }
  async function receiveText(text: string): Promise<void> {
    try { await take(openText(text)) } catch (error) { act.trouble(troubleOf(error)) }
  }

  async function take(list: List, file?: string): Promise<void> {
    if (list.other && file) {
      const ways = await Promise.all([list, list.other].map(async one => ({ list: one, lines: await samplesOf(one) })))
      return go({ at: 'readings', file, ways, chosen: 0 })
    }
    const main = await mainSheet(list)
    go({ at: 'columns', coming: comingOf({ ...(file && { file }), sheets: list.sheets, hidden: false, ...main }), view: {} })
  }

  // ---- the columns

  function columnActs(now: Step & { at: 'columns' }): ColumnActs {
    const { coming } = now
    const change = (next: Coming): void => {
      now.coming = next
      act.draw()
    }
    return {
      change: reading => change(comingOf({ ...coming, reading })),
      async sheet(sheet) {
        const table = await sheet.read()
        now.view = {}
        const { headingRow: _, taken: __, ...rest } = coming
        change(comingOf({ ...rest, sheet, table, hidden: false, reading: readColumns(table.rows) }))
      },
      async includeHidden() {
        const table = await coming.sheet.read(true), fresh = readColumns(table.rows)
        const { headingRow: _, taken: __, reading: old, ...rest } = coming
        // What was chosen above the columns stays.
        const reading = { ...fresh, columns: fresh.columns.map((column, i) => old.columns[i] ?? column) }
        change(comingOf({ ...rest, table, hidden: true, reading }))
        place.querySelector('h2')!.focus()
      },
      apart() {
        change(comingOf({ ...coming, apart: true }))
        place.querySelector('h2')!.focus()
      },
      use: takeList,
      again: () => start('paste'),
      draw: act.draw,
    }
  }

  function takeList(found: Person[]): void {
    step = { at: 'paste', typed: '' } // it is in good hands now
    const { people: before, office } = ownOf(store.doc), home = homeOf(found.map(({ mobile = '' }) => mobile))
    if (before.length) {
      const people = takeOver(found, before), from = office.home ? office : { ...office, home } // whoever has typed the first names has no country yet
      store.change({ people, office: from, sample: false }, both(t => t.notes.replaced(found.length)))
      return back()
    }
    const web = webFrom(found), tidy = tidyCount(found, home), own: Office = { ...(web && { web }), ...office, home }
    store.change({ people: found, office: own, sample: false })
    store.show({ slip: 'look' })
    note(tidy ? tidied(tidy) : both(t => t.notes.replaced(found.length)))
  }

  // ---- the photos

  async function givePhotos(files: File[]): Promise<void> {
    const view = step.at === 'photos' && store.view.paper === 'bring' ? step.view : noPhotos()
    if (view.reading) return
    view.unread = []
    go({ at: 'photos', view })
    await takePhotos(files, view, store, () => {
      const count = place.querySelector('#f-photo-count')
      if (count && view.reading) count.textContent = words().of(view.reading.done, view.reading.all)
    })
    act.draw()
    const first = view.asked[0]
    if (first) place.querySelector<HTMLElement>(`[data-key="whose-${CSS.escape(first.picture)}"]`)?.focus()
  }

  // ---- drawing

  function pasteStep(now: Step & { at: 'paste' }): Inside[] {
    const t = words(), { bring } = t, roomy = matchMedia(ROOMY).matches
    const field = h('textarea', {
      class: `f-catch${now.typed ? ' f-typed' : ''}`, 'aria-label': bring.h, value: now.typed, 'data-key': 'catch', spellcheck: 'false',
      oninput: event => { // somebody types the names here, or says them to the phone
        const { value } = event.target as HTMLTextAreaElement, begins = !now.typed !== !value
        now.typed = value
        if (begins) act.draw()
      },
    })
    async function pasteNow(): Promise<void> {
      try {
        await receiveText(await navigator.clipboard.readText())
      } catch { place.querySelector<HTMLElement>('.f-catch')!.focus() } // the browser does not allow it, but the hand can paste there
    }
    const keys = h('span', { class: 'f-keys', dir: 'ltr', 'aria-hidden': 'true' },
      h('kbd', {}, isMac ? '⌘' : /Ctrl/.exec(bring.p)?.[0]), h('kbd', {}, 'V'))
    const buttons = h('span', { class: 'f-tap' },
      h('button', { class: 'button main', 'data-key': 'tap', onclick: () => void pasteNow() }, icon('paste'), bring.tap),
      h('button', { class: 'button', 'data-key': 'tap-file', onclick: () => start('file') }, icon('file'), bring.choose))
    const example = ({ nameAr = '', nameEn = '', titleAr, titleEn, mobile = '', number = '' }: Person): HTMLElement => {
      const english = other(nameEn, 'en'), arabic = other(nameAr, 'ar')
      const names = t.dir === 'rtl' ? [arabic, english, titleAr] : [english, arabic, titleEn]
      return h('div', { class: 'f-ghost' }, ...[...names, ltr(mobile), ltr(number)].map(one => h('span', {}, one)))
    }
    return [
      h('div', { class: 'f-intro pad' },
        h('h2', { tabindex: -1 }, bring.h),
        h('p', {}, !roomy ? bring.pPhone : isMac ? bring.pMac : bring.p)),
      h('div', { class: 'f-bars' },
        field,
        !now.typed && h('div', { class: 'f-ghosts pad', 'aria-hidden': 'true' },
          roomy && h('div', { class: 'f-ghost f-now' }, h('i', { class: 'f-caret' }), keys),
          h('div', { class: 'f-ghost f-headings' }, ...bring.headings.map(heading => h('span', {}, heading))),
          ...SAMPLE_PEOPLE.slice(0, 7).map(example))),
      !roomy && h('div', { class: 'f-steps pad' }, buttons),
      h('div', { class: 'f-steps pad' },
        now.typed && h('button', { class: 'button main', 'data-key': 'typed', onclick: () => void receiveText(now.typed) }, t.encoding.go),
        h('button', { class: 'button', 'data-key': 'bring-back', onclick: back }, hasOwn(store.doc) ? bring.backOwn : bring.back),
        h('button', { class: 'link', 'data-key': 'type-first', onclick: act.typeFirst }, bring.typeFirst),
        h('span', { class: 'hint f-far' }, bring.enough)),
    ]
  }

  /** Something has come in, and nobody has said yet that it is right. It is nowhere else on this page. */
  const isWaiting = (): boolean => step.at === 'columns' || step.at === 'readings' || (step.at === 'paste' && step.typed !== '')

  function inside(): Inside[] {
    const now = step
    askBeforeLeaving('bringing', isWaiting())
    if (now.at === 'paste') fill(place, ...pasteStep(now))
    else if (now.at === 'readings') {
      fill(place, ...readingsStep(now.file, now.ways, now.chosen, {
        choose(way) { now.chosen = way; act.draw() },
        go: () => {
          const { other: _, ...list } = now.ways[now.chosen]!.list
          take(list, now.file).catch(error => act.trouble(troubleOf(error, now.file)))
        },
        again: () => start('paste'),
      }))
    } else if (now.at === 'photos') {
      const small = new Map(store.problems().flatMap(({ code, person, pixels }) =>
        (code === 'photo.small' && person && pixels ? [[person, pixels.has] as const] : [])))
      fill(place, ...photosStep(now.view, store, small, !matchMedia(ROOMY).matches, {
        choose: () => act.choose(PHOTOS, true, files => void givePhotos(files.filter(isImage))),
        answer(asked, person) {
          const { asked: all, files } = now.view, at = all.indexOf(asked)
          all.splice(at, 1)
          files.set(person, asked.file)
          now.view.found++
          store.change({ people: store.doc.people.map(one => (one.id === person ? { ...one, photo: asked.picture } : one)) })
          act.draw()
          const next = all[at] ?? all[0]
          place.querySelector<HTMLElement>(next ? `[data-key="whose-${CSS.escape(next.picture)}"]` : '[data-key=photos-done]')?.focus()
        },
        done: back,
      }))
    } else drawColumns(now)
    drawSide()
    return [place]
  }

  function drawColumns(now: Step & { at: 'columns' }): void {
    const { coming: { reading }, view } = now, acts = columnActs(now)
    fill(place, ...columnsStep(now.coming, view, acts))
    escape('kinds', false)
    const here = view.menu
    if (here === undefined) return
    const button = place.querySelector<HTMLElement>(`[data-key="kind-${here}"]`)!
    const close = (): void => {
      delete view.menu
      escape('kinds', false)
      act.draw()
      place.querySelector<HTMLElement>(`[data-key="kind-${here}"]`)?.focus({ preventScroll: true })
    }
    const menu = kindMenu(reading, here, {
      close,
      choose(kind) {
        close()
        acts.change(chosenAs(reading, here, kind))
      },
    })
    place.append(menu)
    // Below its button, and inside the window.
    const at = button.getBoundingClientRect(), all = place.getBoundingClientRect(), rtl = words().dir === 'rtl'
    const start = rtl ? all.right - at.right : at.left - all.left, room = all.width - menu.offsetWidth - 8
    menu.style.insetInlineStart = `${Math.max(8, Math.min(start, room))}px`
    menu.style.insetBlockStart = `${at.bottom - all.top + 6}px`
    const floor = matchMedia(ROOMY).matches ? innerHeight : place.querySelector('.f-acts')!.getBoundingClientRect().top
    menu.style.maxHeight = `${Math.max(220, floor - at.bottom - 14)}px`
    const chosen = menu.querySelector<HTMLElement>('[aria-selected=true]')!
    chosen.focus({ preventScroll: true })
    menu.scrollTop = chosen.offsetTop - menu.clientHeight / 2
  }

  // ---- the desk meanwhile

  /** The card of somebody who is not in the store yet. */
  function card(person: Person, people: Person[], office: Office, label: string): HTMLElement | undefined {
    const { settings } = store.doc
    const pages = pagesOf(person, { ...store.job(), office, designs: designsOf(settings, office, people) })
    const front = pages.find(({ design }) => design.kind === 'card')
    if (!front) return undefined
    const canvas = paint(front.page, store.pictures, Math.round(Math.min(280, innerWidth * 0.2)), label)
    canvas.className = 'f-card'
    return canvas
  }
  function drawSide(): void {
    if (!matchMedia(ROOMY).matches) return fill(side)
    const t = words(), { people, office, sample } = store.doc
    if (step.at === 'paste') {
      fill(side, h('div', { class: 'f-drop' }, icon('file'), h('h2', {}, t.bring.drop), h('p', {}, t.bring.types),
        h('button', { class: 'button', 'data-key': 'side-file', onclick: () => start('file') }, t.bring.choose)))
    } else if (step.at === 'columns') {
      const { taken, reading } = step.coming, [first] = taken.people
      const number = reading.columns.find(({ use, because }) => use === 'number' && because === 'content')
      fill(side, first && h('div', { class: 'f-live' }, card(first, taken.people, sample ? {} : office, t.columns.live), h('b', {}, t.columns.live),
        number?.heading.trim() && h('p', {}, t.columns.from(`\u2068${number.heading.trim()}\u2069`)),
        h('p', {}, t.columns.never)))
    } else if (step.at === 'photos') {
      const { files } = step.view, person = people.find(({ id }) => files.has(id)) ?? people.find(({ id }) => id === store.view.person)
      fill(side, person && h('div', { class: 'f-live' }, card(person, people, office, t.captions.card)))
    } else fill(side)
  }

  return {
    start, receive, receiveText, inside,
    beside: desk => fill(desk, side),
    leave: () => {
      const left = step
      escape('kinds', false)
      askBeforeLeaving('bringing', false)
      if (isWaiting()) note(both(t => t.notes.notTaken), { label: both(t => t.encoding.go), act: () => go(left) })
      step = { at: 'paste', typed: '' }
    },
  }
}
