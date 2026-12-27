// Many photos at once. Most find their person by their file name. For every other one the page asks, one question after the other.
import { matchPhotos, nameOf, TROUBLE, type Lang, type Person } from '../../lib/index.ts'
import type { Store } from '../contract.ts'
import { circle, h, icon, withFile, words, type Inside } from '../dom.ts'
import { face } from './face.ts'
import { pathOf } from './files-in.ts'

/** picture: its name in the store. */
export type Asked = { file: string; picture: string }
export type PhotosView = {
  /** Whose photo came from which file, only for what came in now. */
  files: Map<string, string>
  asked: Asked[]
  /** How many files came in, and how many of them have found somebody. */
  came: number
  found: number
  /** While they are read: how many are done. */
  reading?: { done: number; all: number }
  /** Files that this browser cannot open. */
  unread: string[]
}
export const noPhotos = (): PhotosView => ({ files: new Map(), asked: [], came: 0, found: 0, unread: [] })

const IMAGE = /\.(jpe?g|png|webp|gif|avif|bmp|heic|heif)$/i
export const isImage = ({ name, type }: File): boolean => type.startsWith('image/') || IMAGE.test(name)

/** Reads the files one after the other, so 200 of them need no more room than one, and gives each to its person. */
export async function takePhotos(files: File[], view: PhotosView, store: Store, progress: () => void): Promise<void> {
  const byName = new Map<string, File>(), pictures = new Map<string, string>()
  for (const file of files) byName.set(freeName(pathOf(file), byName), file)
  view.reading = { done: 0, all: byName.size }
  for (const [name, file] of byName) {
    try { pictures.set(name, await store.putPicture(file, 'photo')) } catch { view.unread.push(name) }
    view.reading.done++
    progress()
  }
  delete view.reading
  const { found, unsure } = matchPhotos([...pictures.keys()], store.doc.people)
  for (const [person, file] of found) view.files.set(person, file)
  view.asked.push(...unsure.map(file => ({ file, picture: pictures.get(file)! })))
  view.came += pictures.size
  view.found += found.size
  if (!found.size) return
  store.change({
    people: store.doc.people.map(person => {
      const photo = pictures.get(found.get(person.id) ?? '')
      return photo ? { ...person, photo } : person
    }),
  })
}

/** Two files with the same name are two photos: the second one is called "photo (2).jpg". */
function freeName(name: string, taken: ReadonlyMap<string, File>): string {
  let free = name
  for (let n = 2; taken.has(free); n++) free = name.replace(/(\.[^.]*)?$/, ` (${n})$1`)
  return free
}

/** What this browser cannot open, HEIC in most cases, by name as long as these are few. */
function unreadable(files: string[], lang: Lang): HTMLElement[] {
  if (!files.length) return []
  const { label, reason } = TROUBLE.photo(`\u2068${files.slice(0, 3).join(', ')}${files.length > 3 ? ' …' : ''}\u2069`)
  return [h('p', { class: 'f-unread', role: 'alert' }, h('b', {}, ...withFile(label[lang])), ' ', reason[lang])]
}

export type PhotoActs = { choose(): void; answer(asked: Asked, person: string): void; done(): void }

export function photosStep(view: PhotosView, store: Store, small: Map<string, [number, number]>, phone: boolean, act: PhotoActs): Inside[] {
  const t = words(), { photos: p } = t, { doc: { people }, view: { lang }, pictures } = store
  const hasPhoto = ({ photo = '' }: Person): boolean => pictures.has(photo), some = people.some(hasPhoto)
  const { reading, asked, came, found, files, unread } = view

  /** Whoever has no photo yet comes first. Who has been chosen is one of the others then, so nobody is offered twice in a row. */
  function whose(one: Asked, i: number): HTMLElement {
    const image = pictures.get(one.picture)
    const id = `f-whose-${i}`, key = `whose-${one.picture}`
    let byKey = false
    const answer = ({ value }: HTMLSelectElement): void => { if (value) act.answer(one, value) }
    // Only when it is needed, because 30 of these lists with 500 people each would be slow.
    const offer = (select: HTMLSelectElement): void => {
      if (select.options.length > 1) return
      const option = (person: Person): HTMLElement =>
        h('option', { value: person.id }, [nameOf(person, lang), person.number].filter(Boolean).join(', '))
      const without = people.filter(person => !hasPhoto(person)), others = people.filter(hasPhoto).filter(({ id }) => !files.has(id))
      select.append(...without.map(option), ...(without.length && others.length ? [h('hr')] : []), ...others.map(option))
    }
    const select = h('select', {
      class: 'input', id, 'data-key': key,
      onfocus: event => offer(event.currentTarget as HTMLSelectElement),
      onpointerdown: event => offer(event.currentTarget as HTMLSelectElement),
      // The arrow keys change a closed list step by step on some computers. So with the keyboard an answer counts when it is confirmed.
      onkeydown: event => {
        const list = event.currentTarget as HTMLSelectElement
        byKey = event.key !== 'Enter'
        if (byKey || !list.value) return
        event.preventDefault()
        answer(list)
      },
      onchange: event => { if (!byKey) answer(event.currentTarget as HTMLSelectElement) },
      onblur: event => { if (byKey) answer(event.currentTarget as HTMLSelectElement) },
    }, h('option', { value: '' }, p.pick))
    if ((document.activeElement as HTMLElement).dataset.key === key) offer(select) // it is drawn again while somebody is in it
    return h('figure', { class: 'f-asked' },
      h('span', { class: 'f-photo' }, image && face({ id: '', photo: one.picture }, pictures)),
      h('div', {}, h('label', { for: id }, p.who), h('small', { dir: 'ltr' }, one.file), select))
  }
  function shown(person: Person): HTMLElement {
    const tiny = small.get(person.id), missing = !hasPhoto(person), frame = h('span', { class: 'f-photo' }, face(person, pictures))
    if (tiny || (missing && some)) circle(frame, 'photo', person.id)
    return h('figure', {}, frame, h('figcaption', {},
      h('b', {}, nameOf(person, lang)),
      tiny ? h('small', { class: 'wrong' }, p.small(...tiny))
      : missing ? h('small', { class: some ? 'wrong' : '' }, p.none)
      : files.has(person.id) && h('small', { dir: 'ltr' }, files.get(person.id))))
  }
  const order = (person: Person): number => (small.has(person.id) ? 1 : hasPhoto(person) ? 2 : 0)

  return [
    h('div', { class: 'f-intro pad' },
      h('h2', { tabindex: -1 }, p.h),
      h('p', {}, phone ? p.phone : p.p),
      h('div', { class: 'f-go' },
        h('button', {
          class: `button${some || asked.length ? '' : ' main'}`, 'data-key': 'photos-choose',
          disabled: Boolean(reading), onclick: act.choose,
        }, icon('photo'), p.choose),
        h('b', { role: 'status', id: 'f-photo-count' }, reading ? t.of(reading.done, reading.all) : came > 0 && p.matched(found, came))),
      ...unreadable(unread, lang)),
    h('div', { class: 'f-photos' }, ...(some || asked.length
      ? [...asked.map(whose), ...[...people].sort((a, b) => order(a) - order(b)).map(shown)]
      : [])),
    h('div', { class: 'f-steps f-acts pad' },
      h('button', {
        class: `button${some ? ' main' : ''}`, disabled: Boolean(reading), 'data-key': 'photos-done', onclick: act.done,
      }, some ? p.done : p.later),
      h('span', { class: 'hint' }, p.laterNote)),
  ]
}
