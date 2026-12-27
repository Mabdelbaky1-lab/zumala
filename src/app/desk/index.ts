// The desk: everything that is made for the chosen person, the slips that change it, and the sheets for handing it out.
import { foldersZip, fileName, nameOf, partName, type Person } from '../../lib/index.ts'
import type { MountDesk, View } from '../contract.ts'
import { escape, fill, h, words } from '../dom.ts'
import { OPEN } from '../open.ts'
import type { Bench } from './bench.ts'
import { cardSlip } from './card-slip.ts'
import { easel, gallery } from './easel.ts'
import { greetingSlip } from './greeting-slip.ts'
import { chosenPanel, listenForGrips } from './grip.ts'
import { handing } from './handout.ts'
import { letters } from './letter.ts'
import { lookSlip } from './look-slip.ts'
import { partSlip } from './part.ts'
import { large, three } from './pieces.ts'
import { ribbonView } from './ribbon-view.ts'
import { screenOf, type Size } from './room.ts'
import { saver } from './saving.ts'
import { signatureSlip } from './signature-slip.ts'
import { drawSlip } from './slip.ts'
import { stripOf } from './strip.ts'
import { headOf, whoOf } from './tabs.ts'
import { together } from './together.ts'

const HANDING_OUT: readonly View['sheet'][] = ['handout', 'making', 'ready']
const GAP = 18, CAPTION = 30 // CSS pixels between the letter and the pieces, and for the words below these
const TALL = 760 // Lower windows have no room for the woven name above the pieces

export const mountDesk: MountDesk = (desk, store, others) => {
  // These places stay, so nothing that is scrolled or watched is ever replaced as a whole
  const head = h('div', { class: 'd-head' }), who = h('div', { class: 'd-who' }), woven = h('section', { class: 'd-woven' })
  const stage = h('div', { class: 'd-stage', id: 'd-stage', role: 'tabpanel' }), slip = h('aside', { class: 'd-slip' })
  const row = h('div', { class: 'd-strip' }), sheet = h('section', { class: 'd-sheet' })
  const place = { certificate: h('div', { class: 'd-given' }), crop: h('div', { class: 'd-given' }), picture: h('div') }
  let opener: Element | null = null, wasOpen = false, shownIn = '', shownOn = '', paperStrip: HTMLElement | undefined

  const bench: Bench = {
    store, others, easel: easel(store), tiles: gallery(), letters: letters(store, draw), saver: saver(store, draw),
    unfolded: new Set(), redraw: draw,
  }
  const files = handing(bench, () => { if (wasOpen) draw(); else if (head.isConnected) drawHead() })
  const all = together(bench, stage), ribbon = ribbonView(bench)
  const chosen = (): Person | undefined => store.doc.people.find(({ id }) => id === store.view.person)

  function handOut(only?: string): void {
    const person = only && store.doc.people.find(({ id }) => id === only)
    if (person) {
      return void bench.saver.save(async job =>
        ({ name: `${fileName(nameOf(person, job.language))}.zip`, data: await foldersZip({ ...job, people: [person] }) }))
    }
    if (!HANDING_OUT.includes(store.view.sheet)) opener = document.activeElement
    store.show({ sheet: files.place() })
  }

  function drawHead(): void {
    fill(head, ...headOf(store, files.work.label(), () => handOut()))
    const tabs = head.querySelector<HTMLElement>('.d-tabs')!, tab = tabs.querySelector<HTMLElement>('[aria-selected=true]')
    // On a phone the row is wider than the window, and the chosen tab has to be in sight
    const middle = (one: HTMLElement): number => one.getBoundingClientRect().left + one.offsetWidth / 2
    if (tab) tabs.scrollLeft += middle(tab) - middle(tabs)
  }

  /** The room inside of the stage. */
  function roomOf(): Size {
    const { paddingLeft, paddingRight, paddingTop, paddingBottom } = getComputedStyle(stage), px = parseFloat
    return { w: stage.clientWidth - px(paddingLeft) - px(paddingRight), h: stage.clientHeight - px(paddingTop) - px(paddingBottom) }
  }

  function drawStage(person: Person): void {
    const { view } = store, screen = screenOf(innerWidth), room = roomOf()
    if (view.together) return fill(stage, ...all.cells(person, screen, room.w))
    if (view.tab === 'signature') return fill(stage, bench.letters.letter(person), bench.letters.dark(person))
    if (view.tab !== 'all') return fill(stage, ...large(bench, person, screen, room))
    const letter = bench.letters.letter(person)
    fill(stage, letter, ...stage.querySelectorAll(':scope > .d-three')) // the old pieces stay until the room below the letter is known
    fill(stage, letter, three(bench, person, screen, { w: room.w, h: room.h - letter.offsetHeight - GAP - CAPTION }))
  }

  function drawSettings(person: Person): void {
    const { slip: open, tab } = store.view, t = words().slips, now = `${open} ${tab}`
    if (open === 'look') drawSlip(slip, t.look.h, ...lookSlip(bench, person))
    if (open === 'greeting') drawSlip(slip, t.greeting.h, ...greetingSlip(bench, person))
    if (open === 'card') drawSlip(slip, t.card.h, ...cardSlip(bench))
    if (open === 'signature') drawSlip(slip, t.signature.h, ...signatureSlip(bench, person, place.picture))
    if (open === 'part') drawSlip(slip, partName(store.view.part!.id, store.view.lang, true), ...partSlip(bench, person))
    if (open === 'certificate' && OPEN.certificate) {
      drawSlip(slip, t.certificate.h, place.certificate)
      others.more().certificateSlip(place.certificate)
    }
    if (open === 'crop') {
      drawSlip(slip, partName('photo', store.view.lang), place.crop)
      others.more().crop(place.crop, person)
    }
    if (now !== shownIn) slip.scrollTop = 0
    shownIn = now
  }

  function draw(): void {
    const { view } = store, person = chosen(), isOpen = HANDING_OUT.includes(view.sheet) && !!person
    escape(sheet, isOpen && view.paper !== 'bring' && files.close)
    const leave = view.part ? { part: undefined } : view.slip === 'look' && { slip: undefined }
    escape(slip, !isOpen && leave && (() => store.show(leave)))
    if (view.paper === 'bring') { desk.className = 'desk'; return others.frame().beside(desk) }
    const shown = isOpen ? ['d-files'] : [`d-${person ? view.tab : 'none'}`, view.slip && 'd-set', view.part && 'd-part']
    desk.className = ['desk', ...shown].filter(Boolean).join(' ')
    if (!desk.getClientRects().length) return // on a phone the list is in front of it
    if (!person) return fill(desk, ...nothing())
    if (isOpen) {
      if (!wasOpen) sheet.scrollTop = 0
      fill(desk, sheet)
      files.draw(sheet, person)
      if (!wasOpen) {
        const title = sheet.querySelector('h2')!
        title.tabIndex = -1
        title.focus()
      }
      wasOpen = true
      return
    }
    // A hidden part, or one that this person does not have. Only for a photo there is something to do then: to add one.
    if (view.part && view.slip !== 'crop' && !chosenPanel(store, person)) return store.show({ part: undefined })

    const screen = screenOf(innerWidth), isLook = view.slip === 'look' && screen !== 'desk'
    const hasRibbon = screen === 'desk' && view.tab === 'all' && innerHeight >= TALL
    if (isLook) fill(desk, head, row, slip)
    else fill(desk, head, who, hasRibbon && woven, stage, !!view.slip && slip)
    drawHead()
    stage.setAttribute('aria-labelledby', `d-tab-${view.tab}`)
    if (isLook) stripOf(bench, row, person)
    else {
      fill(who, ...whoOf(store, person, others.frame))
      if (view.slip) drawSettings(person)
      if (hasRibbon) fill(woven, ...ribbon(person, woven.clientWidth))
      drawStage(person)
    }
    if (isLook) drawSettings(person)
    // In a small window it is the page that is scrolled, and another place begins at its top
    const page = isLook ? 'look' : view.tab
    if (page !== shownOn && screen !== 'desk') scrollTo(0, 0)
    shownOn = page
    if (wasOpen) {
      wasOpen = false
      const key = opener instanceof HTMLElement ? opener.dataset.key : undefined
      const back = opener?.isConnected ? opener : document.querySelector(`[data-key="${CSS.escape(key ?? 'download')}"]`)
      if (back instanceof HTMLElement) back.focus()
    }
  }

  function nothing(): HTMLElement[] {
    const t = words()
    return [h('div', { class: 'd-empty' },
      h('p', {}, t.empty.desk),
      h('button', { class: 'button d-only-phone', 'data-key': 'paste', onclick: () => others.frame().bring('paste') }, t.paste),
      h('div', {}, h('i'), h('i'), h('i')))]
  }

  const strip = (place: HTMLElement): void => {
    paperStrip = place
    const person = chosen()
    if (screenOf(innerWidth) === 'desk' || !person) fill(place)
    else stripOf(bench, place, person)
  }

  listenForGrips(stage, store, chosen)
  for (const what of ['doc', 'view', 'pictures', 'problems'] as const) store.on(what, draw)
  let later = 0
  addEventListener('resize', () => {
    clearTimeout(later)
    later = setTimeout(() => { draw(); if (paperStrip) strip(paperStrip) }, 60)
  })
  draw()
  return { handOut, strip }
}
