// The signature as it will be read: at the end of a letter, and once more as a dark mail program shows it. It stands in a frame of its
// own, without scripts, so nothing of this page changes how it looks. What is seen here is what is copied.
import {
  contrast, copy, firstNameOf, isWebFolder, messageFor, mix, nameOf, pagesOf, signaturesOf, type Page, type Person, type Signature,
} from '../../lib/index.ts'
import type { Store } from '../contract.ts'
import { both, fill, h, icon, ltr, note, words } from '../dom.ts'
import { hasOwn } from '../store.ts'
import type { Texts } from '../texts.ts'

/** Whose company is it? The letter of the sample office speaks of its work, any other one is neutral. */
export const letterOf = (t: Texts, sample: boolean): { subject: string; lines: string[] } =>
  (sample ? { subject: t.subject, lines: t.letter } : { subject: t.subjectOwn, lines: t.letterOwn })

const NIGHT = '#1a1e23', ENOUGH = 6
/** What most dark mail programs do: grounds become dark, words become light, and strong colours stay. */
export function darkened(html: string): string {
  const lighter = (ink: string): string => (contrast(ink, NIGHT) < ENOUGH ? mix(ink, '#ffffff', 0.9) : ink)
  const ground = (colour: string): string => {
    const light = contrast(colour, '#000000')
    return light > 15 ? '#3a4149' : light < 2.2 ? mix(colour, '#ffffff', 0.72) : colour
  }
  return html
    .replace(/([^-\w])color:(#[0-9a-f]{6})/gi, (_, before: string, ink: string) => `${before}color:${lighter(ink)}`)
    .replace(/(bgcolor="|background(?:-color)?:)(#[0-9a-f]{6})/gi, (_, before: string, colour: string) => before + ground(colour))
}

/** The page of a signature. Mails show only pictures that are on the web, so without an address for them there is none here either. */
export function signaturePage(store: Store, person: Person): Page | undefined {
  const page = store.pages(person).find(({ design }) => design.kind === 'signature')?.page
  if (isWebFolder(store.doc.office.pictureFolder) || !page?.items.some(({ kind }) => kind === 'image')) return page
  const { kit, designs, office } = store.job(), only = designs.filter(({ kind }) => kind === 'signature')
  return pagesOf(person, { office, kit: { ...kit, picture: () => undefined }, designs: only })[0]!.page
}

export type Letters = {
  /** The signature of this person. It is made at every change, because Safari copies only in the moment of the click. */
  signature(person: Person): Signature | undefined
  letter(person: Person): HTMLElement
  dark(person: Person): HTMLElement
  copyMessage(person: Person): void
}

/** redraw: is called when a signature is ready that was not there at the last drawing. */
export function letters(store: Store, redraw: () => void): Letters {
  // These elements stay, because a frame that is moved in the page loads again
  const light = h('div', { class: 'd-sign' }), dark = h('div', { class: 'd-sign' })
  const paper = h('div', { class: 'd-letter' }), night = h('figure', { class: 'd-night' }), black = h('div', { class: 'd-letter' }, dark)
  let from: unknown[] = [], made: { id: string; signature?: Signature } | undefined, addresses: string[] = [], copied = 0

  async function make(person: Person): Promise<void> {
    const { office } = store.doc, design = store.designs().find(({ kind }) => kind === 'signature')
    const now = [person, office, design, store.pictures.get(person.photo ?? ''), store.pictures.get(office.logo ?? ''), store.view.lang]
    if (now.every((one, i) => one === from[i])) return
    from = now
    const { of, pictures } = await signaturesOf({ ...store.job(), people: [person] }, isWebFolder(office.pictureFolder) ? 'web' : 'none')
    if (from !== now) return
    const signature = of(person)
    made = { id: person.id, signature }
    for (const address of addresses) URL.revokeObjectURL(address)
    // This page asks no other address for anything. So the frame shows our own copy of a picture, and the copied code its place on the web.
    let seen = signature?.html ?? ''
    addresses = pictures.map(({ name, data }) => {
      const own = URL.createObjectURL(new Blob([data as BlobPart], { type: 'image/png' }))
      seen = seen.replaceAll(`${office.pictureFolder!.replace(/\/*$/, '/')}${name}`, own)
      return own
    })
    const page = signaturePage(store, person), title = words().pictureOf.signature(nameOf(person, store.view.lang))
    show(light, seen, title, page)
    show(dark, darkened(seen), title, page)
    redraw()
  }

  const ready = (person: Person): Signature | undefined => {
    void make(person)
    return made?.id === person.id ? made.signature : undefined
  }
  const press = (person: Person): void => {
    const signature = ready(person)
    if (!signature || !copy(signature)) return void note(both(t => t.notes.noCopy))
    clearTimeout(copied)
    copied = setTimeout(() => { copied = 0; redraw() }, 2000)
    note(both(t => t.copied))
    redraw()
  }
  return {
    signature: ready,
    letter(person) {
      const t = words(), { subject, lines } = letterOf(t, !hasOwn(store.doc))
      ready(person)
      fill(paper,
        h('div', { class: 'd-mail' },
          h('span', {}, t.to, ' ', ltr('faris@example.com')), h('b', {}, subject), h('b', { class: 'd-short' }, t.captions.signature),
          h('button', { class: 'button lean', 'data-key': 'copy', onclick: () => press(person) },
            icon(copied ? 'tick' : 'copy'), copied ? t.copiedShort : t.copySignature)),
        h('div', { class: 'd-text' }, ...lines.map(line => h('p', {}, line))),
        light)
      return paper
    },
    dark(person) {
      const t = words().slips.signature
      ready(person)
      fill(night, black, h('figcaption', {}, h('b', {}, t.dark), ' ', h('span', {}, t.darkNote)))
      return night
    },
    copyMessage(person) {
      const signature = ready(person)
      const done = signature && copy(messageFor(person, signature, store.view.lang))
      note(done ? both(t => t.notes.messageCopied(firstNameOf(person, t.dir === 'rtl' ? 'ar' : 'en'))) : both(t => t.notes.noCopy))
    },
  }
}

/** Puts the code of a mail into a frame. The old one stays until the new one is drawn, so nothing flickers. */
function show(place: HTMLElement, html: string, title: string, { w, h: high }: Pick<Page, 'w' | 'h'> = { w: 0, h: 0 }): void {
  place.style.setProperty('--wide', `${w}px`)
  place.style.setProperty('--high', `${high}px`)
  const frame = h('iframe', {
    sandbox: 'allow-same-origin', title, class: 'd-coming', srcdoc: `<body style="margin:0">${html}</body>`,
    onload: () => {
      frame.classList.remove('d-coming')
      // A preview leads nowhere, so nobody has to go through its links with the Tab key. The copied signature keeps them.
      for (const link of frame.contentDocument!.querySelectorAll('a')) link.tabIndex = -1
      for (const old of [...place.children]) if (old !== frame && !old.matches('.d-coming')) old.remove()
    },
  })
  for (const late of [...place.querySelectorAll('.d-coming')]) late.remove()
  place.append(frame)
}
