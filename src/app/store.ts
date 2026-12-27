// What the page knows: the list, the office, the look, the pictures, and what is worked out from them.
// It knows nothing of the page itself. Whoever shows something reads it here, and is told when it changes.
import {
  browserKit, checkPeople, designsOf, detailsFor, fieldsIn, forPerson, givenTo, layout, ListError, loadFonts, loadLogo, loadPicture, occasionOf,
  pause, SAMPLE_FIRST, SAMPLE_OFFICE, SAMPLE_PEOPLE, START, today,
  type Both, type Design, type Given, type Kit, type Loaded, type Office, type Page, type Person, type Pictures, type Problem,
  type Project, type SavedPicture,
} from '../lib/index.ts'
import type { Doc, Store, View } from './contract.ts'
import { OPEN } from './open.ts'

/** What somebody sees who was never here: two invented people in an invented office, one of them on the desk. */
export const SAMPLE = { people: SAMPLE_PEOPLE, office: SAMPLE_OFFICE, settings: START, sample: true } as const satisfies Project
export const FIRST_VIEW: Omit<View, 'lang'> = {
  tab: 'all', person: SAMPLE_FIRST, together: false, slip: undefined, part: undefined, paper: 'list', sheet: undefined, place: 'list',
}

/** What somebody has brought or typed: the list without our invented people, and the office without what was invented for it. */
export function ownOf({ people, office, sample }: Doc): Pick<Doc, 'people' | 'office' | 'sample'> {
  if (!sample) return { people, office, sample }
  const typed = Object.entries(office).filter(([field, value]) => value && value !== SAMPLE_OFFICE[field as keyof Office])
  return { people: people.filter(person => !person.sample), office: Object.fromEntries(typed), sample: false }
}
/** Whoever only plays with the sample has nothing to lose. */
export function hasOwn(doc: Doc): boolean {
  const { people, office } = ownOf(doc)
  return !doc.sample || people.length > 0 || Object.keys(office).length > 0
}

/** The slip that is open in a tab as long as nothing on the piece is chosen. */
const OWN_SLIP = { all: undefined, signature: 'signature', card: 'card', greeting: 'greeting', certificate: 'certificate' } as const
/** The sheets that take the place of the pieces. On a phone they are the place "Download". */
const HANDING_OUT: readonly View['sheet'][] = ['handout', 'making', 'ready']

/** How wide the paper is: the whole list, only the names beside an open slip or a large piece, or all the room for a list that comes in. */
export function paperOf({ paper, tab, slip, sheet }: View): 'list' | 'narrow' | 'wide' {
  if (paper === 'bring') return 'wide'
  return tab !== 'all' || slip || HANDING_OUT.includes(sheet) ? 'narrow' : 'list'
}

/**
 * The view after somebody has asked for something. What belongs to it is decided here, so each part of the page only says what
 * it wants, and does not have to know what the others have open. What is named always holds.
 */
function viewAfter(now: View, next: Partial<View>): View {
  const to = { ...now }, set = (more: Partial<View>): void => { Object.assign(to, more) }
  const tab = next.tab ?? (next.slip === 'look' ? 'all' : now.tab), whole = { slip: OWN_SLIP[tab], part: undefined }
  if (next.tab || next.slip === 'look') set({ ...whole, tab, together: false, paper: 'list', sheet: undefined, place: 'results' })
  if (next.together) set(whole)
  if (next.person !== undefined || next.part) set({ together: false })
  if ('part' in next) set(next.part ? { slip: next.part.id === 'photo' ? 'crop' : 'part' } : whole)
  if (next.paper === 'bring') set({ sheet: undefined, place: 'list' })
  if (HANDING_OUT.includes(next.sheet)) set({ place: 'download', paper: 'list' })
  else if ('sheet' in next && now.place === 'download') set({ place: 'results' })
  if (next.place) set({ sheet: undefined })
  set(next)
  return to
}

const STEPS = 20      // of Undo
const ONE_WORD = 1000 // ms. Two changes in the same place that follow each other this quickly are one step.
const AT_ONCE = 200   // ms of work for the first answer about a list, so that it does not appear without its circles
const PIECE = 40      // ms of work after a change, before whoever types gets a turn

/** What a step of Undo brings back. whose: every office has a number of its own, because what went out belongs to one of them. */
type Step = { doc: Doc; pictures: Pictures; whose: number }
/** A page with everything that it was made from. It is right as long as all of that is the same. */
type Laid = { person: Person; office: Office; photo: Loaded | undefined; logo: Loaded | undefined; page: Page }
type What = Parameters<Store['on']>[0]

/** kit: how texts are measured. tell: gets the message of a change, to be shown with "Undo". */
export function createStore(
  start: { doc: Doc; view: View; pictures: Pictures },
  kit: Kit = browserKit(start.pictures),
  tell: (said: Both) => void = () => {},
): Store {
  const { pictures } = start, past: Step[] = [], future: Step[] = [], laid = new WeakMap<Design, Map<string, Laid>>()
  const listeners: Record<What, Set<() => void>> = { doc: new Set(), view: new Set(), pictures: new Set(), problems: new Set() }
  let { doc, view } = start, problems: readonly Problem[] = [], made: { doc: Doc; day: string; designs: Design[] } | undefined
  let whose = 0, offices = 0, run = 0, last = { places: '', at: 0 }
  const news = (what: What): void => { for (const act of [...listeners[what]]) act() }

  // ---- changes and steps

  const now = (): Step => ({ doc, pictures: new Map(pictures), whose })

  /** Before every change. places: where it is, so that a word that is typed becomes one step and not ten. */
  function remember(places: string): void {
    const at = Date.now()
    if (!past.length || places !== last.places || at - last.at > ONE_WORD) past.push(now())
    if (past.length > STEPS) past.shift()
    future.length = 0
    last = { places, at }
  }

  /** another: the list of another office. What was remarked about the old one says nothing about it, and its number 2 is somebody else. */
  function become(next: Doc, another = false): void {
    const { person } = view, place = doc.people.findIndex(({ id }) => id === person)
    doc = next
    const neighbour = doc.people[Math.max(place, 0)] ?? doc.people.at(-1) // of somebody who has left the list
    const chosen = another ? doc.people[0] : doc.people.find(({ id }) => id === person) ?? neighbour
    if (chosen?.id !== person) view = { ...view, person: chosen?.id ?? '' }
    if (another) checkAtOnce()
    else void check()
    news('doc')
    if (view.person !== person) news('view')
  }

  function step(from: Step[], to: Step[]): boolean {
    const then = from.pop()
    if (!then) return false
    to.push(now())
    last = { places: '', at: 0 }
    const another = then.whose !== whose, moved = [...then.pictures].filter(([name, picture]) => pictures.get(name) !== picture)
    for (const [name, picture] of moved) pictures.set(name, picture)
    whose = then.whose
    // What went out has gone out, so a step back does not take it back.
    become(withGiven(then.doc, another ? then.doc.given : doc.given), another)
    if (moved.length) news('pictures')
    return true
  }

  // ---- what is worked out

  function designs(): Design[] {
    const { settings, office, people } = doc, day = today()
    if (made?.day === day && made.doc.settings === settings && made.doc.office === office && made.doc.people === people) return made.designs
    // A design that comes out the same stays the same, and so do its pages.
    const known = new Map(made?.designs.map(design => [JSON.stringify(design), design]))
    const open = designsOf(settings, office, people, day).filter(({ kind }) => OPEN.certificate || kind !== 'certificate')
    made = { doc, day, designs: open.map(design => known.get(JSON.stringify(design)) ?? design) }
    return made.designs
  }

  function pageOf(person: Person, design: Design): Page {
    const { office } = doc, photo = pictures.get(person.photo ?? ''), logo = pictures.get(office.logo ?? '')
    const pages = laid.get(design) ?? new Map<string, Laid>(), known = pages.get(person.id)
    if (known?.person === person && known.office === office && known.photo === photo && known.logo === logo) return known.page
    const page = layout(forPerson(design, person), detailsFor(person, design, office), kit)
    laid.set(design, pages.set(person.id, { person, office, photo, logo, page }))
    return page
  }
  /** What this person really gets: a certificate only when ticked. */
  const outgoing = (person: Person): Page[] =>
    designs().filter(({ only }) => !only || only.includes(person.id)).map(design => pageOf(person, design))

  /** Lays out whoever is not laid out yet, for about so many milliseconds. True when nobody is left. */
  function layOut(ms: number): boolean {
    const end = Date.now() + ms
    for (const person of doc.people) {
      outgoing(person)
      if (Date.now() > end) return false
    }
    return true
  }

  /** The old answer stays until the new one is complete, and a newer change drops a run that is not finished. */
  async function check(): Promise<void> {
    const mine = ++run
    do {
      await pause()
      if (mine !== run) return
    } while (!layOut(PIECE))
    answer()
  }
  function checkAtOnce(): void {
    run++
    problems = []
    if (layOut(AT_ONCE)) answer()
    else void check()
  }
  function answer(): void {
    const { people, office, sample } = doc
    const shown = fieldsIn(designs()), hasPicture = (name: string): boolean => pictures.has(name)
    const found = checkPeople(people, { shown, home: office.home, sample, hasPicture, pages: outgoing })
    if (JSON.stringify(found) === JSON.stringify(problems)) return
    problems = found
    news('problems')
  }
  checkAtOnce()

  return {
    get doc() { return doc },
    get view() { return view },
    pictures,

    change(asked, said) {
      const whole = { ...doc, ...asked }, isOver = whole.sample && !whole.people.some(({ sample }) => sample) // the last invented one has left
      const next = isOver ? { ...asked, ...ownOf(whole) } : asked
      const another = doc.sample && next.sample === false, to = { ...(another ? forAnother(doc) : doc), ...next }
      const places = placesOf(withGiven(doc), withGiven(to)).join()
      if (places) remember(places)
      else if (to.given === doc.given) return
      if (another) whose = ++offices
      become(to, another)
      if (said) tell(said)
    },
    show(next) {
      const to = viewAfter(view, next)
      if (!placesOf(view, to).length) return
      view = to
      news('view')
    },
    undo: () => step(past, future),
    redo: () => step(future, past),

    async putPicture(file, what) {
      const picture = await (what === 'logo' ? loadLogo : loadPicture)(file).catch(() => { throw new ListError(what) })
      // The clock gives a number that no picture ever had, not even one that went out last year. So the next download sees who needs a
      // new card.
      let number = Date.now()
      while (pictures.has(`${what}-${number}`)) number++
      pictures.set(`${what}-${number}`, picture)
      news('pictures')
      return `${what}-${number}`
    },
    placePicture(name, place) {
      const picture = pictures.get(name)
      if (!picture) return
      remember(name)
      pictures.set(name, { ...picture, ...place })
      void check()
      news('pictures')
    },

    async open(project, saved, forget = false) {
      const loaded = await prepare(project, saved)
      if (forget) {
        past.length = future.length = 0
        pictures.clear()
      } else remember('')
      for (const [name, picture] of loaded) pictures.set(name, picture)
      whose = ++offices
      become({ ...project, sample: project.sample ?? false }, true)
      news('pictures')
    },
    toSave() {
      const { sample, ...project } = withGiven(doc, givenTo(doc.people, doc.given))
      const used = new Set([doc.office.logo, ...doc.people.map(({ photo }) => photo)])
      const saved = [...pictures].filter(([name]) => used.has(name))
        .map(([name, picture]) => [name, { file: picture.file, ...placeIn(picture) }] as const)
      return { project: { ...project, ...(sample && { sample }) }, pictures: new Map(saved) }
    },

    designs,
    pages: person => designs().map(design => ({ design, page: pageOf(person, design) })),
    problems: () => problems,
    coming: () => occasionOf(doc.settings),
    job: more => ({ people: doc.people, office: doc.office, designs: designs(), pictures, kit, language: view.lang, ...more }),
    on(what, act) {
      listeners[what].add(act)
      return () => { listeners[what].delete(act) }
    },
  }
}

type Placing = Omit<SavedPicture, 'file'>
/** Where a picture stands in its frame, when somebody has moved it. */
const placeIn = ({ middle, zoom }: Placing): Placing => ({ ...(middle && { middle }), ...(zoom && { zoom }) })

/**
 * Whatever a saved list needs before anything of it is laid out: the letters that it has chosen, and its pictures.
 * One that cannot be read is left out, and the list says whose photo is missing.
 */
export async function prepare({ office, settings }: Project, saved: ReadonlyMap<string, SavedPicture>): Promise<Pictures> {
  await Promise.all([settings.greeting, settings.certificate].map(({ letters }) => letters && loadFonts(letters)))
  const loaded = await Promise.all([...saved].map(async ([name, kept]) => {
    const picture = await (name === office.logo ? loadLogo : loadPicture)(kept.file, true).catch(() => undefined)
    return picture && ([name, { ...picture, ...placeIn(kept) }] as const)
  }))
  return new Map(loaded.filter(entry => entry !== undefined))
}

const withGiven = ({ given: _, ...rest }: Doc, given?: Given): Doc => ({ ...rest, ...(given && { given }) })
/** What stays for the list of another office: the look, but nobody who is only known by a number. There number 2 is somebody else. */
function forAnother(doc: Doc): Doc {
  const { settings, ...rest } = withGiven(doc), { signer: _, ...certificate } = settings.certificate
  return { ...rest, settings: { ...settings, certificate: { ...certificate, people: [] } } }
}

/** Where two states differ: ".people.4.mobile". What is the same object is not looked into, so this is quick for a long list. */
function placesOf(a: unknown, b: unknown, place = ''): string[] {
  if (a === b) return []
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return [place]
  return Object.keys({ ...a, ...b }).flatMap(key => placesOf(a[key as never], b[key as never], `${place}.${key}`))
}
