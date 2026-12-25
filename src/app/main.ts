// Puts the page together: its language, the list of the last visit or our sample office, the three parts, and the memory.
import { loadFonts, samplePictures } from '../lib/index.ts'
import type { Desk, Frame, More, Others, Store } from './contract.ts'
import { mountDesk } from './desk/index.ts'
import { isTyping, note } from './dom.ts'
import { mountFrame } from './frame/index.ts'
import { keep, kept } from './kept.ts'
import { mountMore } from './more/index.ts'
import { OPEN } from './open.ts'
import { createStore, FIRST_VIEW, paperOf, prepare, SAMPLE } from './store.ts'
import { TEXTS } from './texts.ts'

const root = document.documentElement, byId = (id: string): HTMLElement => document.getElementById(id)!
const skip = byId('skip'), paper = byId('paper'), desk = byId('desk')

export const page = start()

async function start(): Promise<{ store: Store; frame: Frame; desk: Desk; more: More }> {
  const [own] = await Promise.all([kept(), loadFonts().catch(() => {})]) // without its fonts the page still works, with those of the system
  const doc = own ? { ...own.project, sample: false } : SAMPLE
  const pictures = own ? await prepare(own.project, own.pictures) : await samplePictures()
  const lang = root.lang === 'ar' ? 'ar' : 'en', person = own ? own.project.people[0]?.id ?? '' : FIRST_VIEW.person
  let message: { close(): void } | undefined
  const store = createStore({ doc, view: { ...FIRST_VIEW, lang, person }, pictures }, undefined, said => {
    message = note(said, { label: { ar: TEXTS.ar.undo, en: TEXTS.en.undo }, act: () => store.undo() })
  })
  store.on('doc', () => message?.close()) // its "Undo" would take back something else now
  store.on('view', () => dress(store)) // before the parts, so that the direction is right when they draw
  dress(store)

  const parts = {} as { frame: Frame; desk: Desk; more: More }
  const others: Others = { frame: () => parts.frame, desk: () => parts.desk, more: () => parts.more }
  // "More" draws into the desk, and the desk into the paper. In this order each one stands before somebody asks it for something.
  parts.more = mountMore(store, others)
  parts.desk = mountDesk(desk, store, others)
  parts.frame = mountFrame(paper, store, others)
  keep(store, own?.at)
  listen(store)
  window.onerror = window.onunhandledrejection = null // the page stands, so its browser is not too old
  // After the first picture of the page. Without it, everything works as long as there is a network.
  requestAnimationFrame(() => setTimeout(() => navigator.serviceWorker?.register('sw.js').catch(() => {})))
  return { store, ...parts }
}

/** What belongs to none of the parts: language and direction, the title, the names of the two halves, and how wide the paper is. */
function dress({ view }: Store): void {
  const { lang, tab, place } = view, t = TEXTS[lang]
  const { sig, card, greet, cert } = t.tabs
  const part = { all: '', signature: sig, card, greeting: greet, certificate: OPEN.certificate ? cert : '' }[tab]
  if (root.lang !== lang) {
    history.replaceState(null, '', `?lang=${lang}`) // so a colleague can be sent the page in the right language
    try { localStorage.setItem('zumala.lang', lang) } catch { /* a browser that keeps nothing begins in its own language next time */ }
  }
  root.lang = lang
  root.dir = t.dir
  document.title = part ? t.titleOf(part) : t.title
  document.body.dataset.paper = paperOf(view)
  document.body.dataset.place = place
  skip.textContent = t.skip
  paper.setAttribute('aria-label', t.listName)
  desk.setAttribute('aria-label', t.deskName)
}

function listen(store: Store): void {
  skip.addEventListener('click', event => {
    event.preventDefault()
    if (store.view.place === 'list') store.show({ place: 'results' }) // on a phone the desk is hidden behind the list
    desk.focus()
  })
  document.addEventListener('keydown', event => {
    const { key, code, shiftKey } = event
    const isZ = /^[a-z]$/i.test(key) ? /z/i.test(key) : code === 'KeyZ' // an Arabic keyboard has another letter on it
    if (!isZ || !(event.ctrlKey || event.metaKey) || event.altKey || isTyping()) return
    event.preventDefault()
    if (shiftKey) store.redo()
    else store.undo()
  })
}
