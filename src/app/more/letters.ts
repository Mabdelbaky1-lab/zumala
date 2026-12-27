// The window with the letters: the sign of every letter, the band of any name that somebody types, and the whole team on one sheet.
import {
  bandToSave, copy, FILE_NAMES, fileName, letters, letterSigns, palette, pngOf, POSTER_FROM, posterPages, posterPdf, teamSheets, wovenName,
} from '../../lib/index.ts'
import type { Store } from '../contract.ts'
import { both, fill, h, icon, note, paint, ROOMY, say, sheet, words } from '../dom.ts'
import { OPEN } from '../open.ts'
import { addressOf, LONGEST, nameIn, readable } from './band-address.ts'
import { fileButton } from './make-file.ts'

const SIGN = 44, BAND = 64, POSTER = 134 // px
const COPIED = 2000 // ms

/** view.sheet says whether the window is there. Gives the way to open it from a button. */
export function lettersWindow(store: Store): (opener?: HTMLElement) => void {
  let shown: { close(): void } | undefined, from: HTMLElement | null | undefined, typed: string | undefined, drawn: unknown[] = []
  const box = h('section', { class: 'm-letters' })

  /** The name in the field: what somebody has typed or was sent, else that of the chosen person. */
  function nameNow(): string {
    const { people } = store.doc, person = people.find(({ id }) => id === store.view.person)
    return typed ?? (person?.nameAr || person?.nameEn || '')
  }

  function open(): void {
    draw()
    shown = sheet(box, words().sheets.letters.h, from, () => {
      shown = from = typed = undefined
      if (nameIn(location.hash) !== undefined) history.replaceState(history.state, '', location.pathname + location.search)
      if (store.view.sheet === 'letters') store.show({ sheet: undefined })
    })
    weave() // now the band knows how wide it is
    const field = box.querySelector('input')!
    if (document.activeElement === field) field.select() // so the first key writes a name of one's own
  }

  function follow(): void {
    const { view, doc } = store, now = [view.lang, doc]
    if (view.sheet !== 'letters') return shown?.close()
    if (!shown) open()
    else if (now.some((one, i) => one !== drawn[i])) { draw(); weave() }
  }

  function draw(): void {
    const { doc: { people, settings: { colour, second } }, view: { lang }, pictures } = store, t = words(), l = t.sheets.letters
    drawn = [lang, store.doc]
    const signs = letterSigns(palette(colour, second)).map(({ letter, page }) => {
      const picture = paint(page, pictures, SIGN, '')
      picture.setAttribute('aria-hidden', 'true')
      return h('li', { 'data-letter': letter }, picture, letter)
    })
    // On a phone the keyboard would cover the window before somebody has seen it. And who was sent a name wants to see that one.
    const typeAtOnce = from !== null && matchMedia(ROOMY).matches
    fill(box,
      h('button', {
        class: 'quiet m-close', 'aria-label': t.sheets.privacy.close, 'data-key': 'letters-close', onclick: () => shown?.close(),
      }, icon('x')),
      h('h2', {}, l.h),
      h('p', {}, l.p),
      h('ul', { class: 'm-signs', lang: 'ar', dir: 'rtl' }, ...signs),
      h('div', { class: 'm-try' },
        h('label', { class: 'field' }, l.type, h('input', {
          class: 'input big', dir: 'auto', maxlength: LONGEST, value: nameNow(), 'data-key': 'letters-name', autofocus: typeAtOnce,
          autocomplete: 'off', spellcheck: 'false',
          oninput: ({ target }) => { typed = readable((target as HTMLInputElement).value); weave() },
        })),
        h('div', { class: 'm-band' })),
      h('div', { class: 'm-take' },
        fileButton('letters-save', l.save, saveBand), h('p', { class: 'hint' }, l.saveP),
        h('button', { class: 'button lean', 'data-key': 'letters-link', onclick: copyLink }, icon('copy'), l.link),
        h('p', { class: 'hint' }, l.linkP)),
      h('p', { class: 'hint m-sound' }, l.sound),
      people.length >= POSTER_FROM && h('hr'),
      people.length >= POSTER_FROM && team())
  }

  /** The band of the name in the field, and its letters among all the others. At every key, so nothing else is drawn again. */
  function weave(): void {
    const { settings: { colour, second } } = store.doc, t = words(), name = nameNow(), woven = new Set(letters(name))
    const signs = box.querySelector('.m-signs')!, place = box.querySelector('.m-band')!, wide = place.clientWidth
    signs.setAttribute('aria-label', t.sheets.letters.marked(name))
    for (const sign of box.querySelectorAll<HTMLElement>('[data-letter]')) sign.classList.toggle('m-woven', woven.has(sign.dataset.letter!))
    place.replaceChildren(paint(wovenName(name, wide, BAND, palette(colour, second)), store.pictures, wide, t.ribbon.h(name)))
    for (const key of ['save', 'link']) box.querySelector<HTMLButtonElement>(`[data-key=letters-${key}]`)!.disabled = !woven.size
  }

  async function saveBand(): Promise<[Uint8Array, string]> {
    const { colour, second } = store.doc.settings, name = nameNow()
    return [await pngOf(bandToSave(name, palette(colour, second)), store.pictures), fileName(name, '.png')]
  }

  function copyLink({ currentTarget }: MouseEvent): void {
    const link = addressOf(location.href, store.view.lang, nameNow()), t = words(), button = currentTarget as HTMLElement
    if (!copy({ html: link, text: link })) return void note(both(texts => texts.notes.noCopy))
    button.replaceChildren(icon('tick'), t.copiedShort)
    say(t.copiedShort)
    setTimeout(() => button.replaceChildren(icon('copy'), words().sheets.letters.link), COPIED)
  }

  function team(): HTMLElement {
    const { doc: { people }, view: { lang }, pictures } = store, l = words().sheets.letters, { paper, looks } = teamSheets(people)
    return h('div', { class: 'm-team' },
      paint(posterPages(store.job())[0]!, pictures, POSTER, l.team),
      h('div', {},
        h('h3', {}, l.team),
        h('p', {}, l.teamP),
        fileButton('letters-poster', l.poster(paper, looks.length), async () =>
          [await posterPdf(store.job()), fileName(FILE_NAMES[lang].poster, '.pdf')])))
  }

  function byAddress(): void {
    const name = nameIn(location.hash)
    if (name === undefined) return
    typed = name || undefined
    if (shown) { draw(); weave() }
    else {
      from = null
      store.show({ sheet: 'letters' })
    }
  }

  if (OPEN.letters) {
    store.on('view', follow)
    store.on('doc', follow)
    addEventListener('hashchange', byAddress)
    byAddress()
  }
  return opener => {
    from = opener
    if (OPEN.letters) store.show({ sheet: 'letters' })
  }
}
