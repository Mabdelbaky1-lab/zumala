// "Ready to hand out": what goes into the download, for whom it is, and how large it will be. After the first download it begins with
// the question whether only the new things are needed.
import {
  changedIn, changedSince, countOf, everyonePage, fieldsIn, FILE_NAMES, givenTo, leadsToPhotos, making,
  nameOf, offeredUntil, phonesLeftOut, piecesIn, sizesOf, ticked, written,
  type Contents, type Design, type Entry, type Job, type Person, type Piece,
} from '../../lib/index.ts'
import { both, choice, fill, h, icon, note, words, type Inside } from '../dom.ts'
import { OPEN } from '../open.ts'
import { removeSamples, samplesIn } from '../samples.ts'
import type { Bench } from './bench.ts'
import {
  canHaveCertificates, canHavePoster, contentsOf, firstTicks, foldersFor, freshOf, projectAfter, type Fresh, type Ticks,
} from './contents.ts'
import { artOf } from './entry-art.ts'
import { progressOf, worker, type Work } from './making.ts'
import { readySheet } from './ready.ts'
import { closeButton, comma, hint, link } from './slip.ts'

/** The staff page as a file: its script, its style and its fonts. Only the download needs them, so only the sheet loads them. */
const loadStaffParts = async (): Promise<StaffFile> => await import(STAFF_FILE) as StaffFile

export type Handing = {
  work: Work
  /** Draws the sheet that is asked for: the choice, the progress, or what to do now. */
  draw(sheet: HTMLElement, person: Person): void
  /** Where the work is just now. */
  place(): 'handout' | 'making' | 'ready'
  close(): void
}

export function handing(bench: Bench, redraw: () => void): Handing {
  const { store } = bench, work = worker(store, redraw)
  let picked: Partial<Ticks> = {}, isOver = true // whether "The files are ready" has been left behind
  let known: { of: readonly unknown[]; sizes?: Partial<Record<Entry, number>>; stop: AbortController } | undefined

  const fresh = (): Fresh | undefined => freshOf(store.job(), store.doc.given)
  function ticksNow(news: Fresh | undefined): Ticks {
    const isAll = picked.onlyNew === false, first = firstTicks(store.doc, isAll ? undefined : news), can = { ...first, ...picked }
    return {
      ...can,
      cards: can.cards && (isAll || !news || news.card.length > 0),
      greetings: can.greetings && (isAll || !news || news.greeting.length > 0),
      folders: can.folders && (isAll || !news || foldersFor(news).length > 0),
      certificates: can.certificates && canHaveCertificates(store.doc),
      poster: can.poster && canHavePoster(store.doc),
    }
  }
  const pick = (next: Partial<Ticks>): void => { picked = { ...picked, ...next }; bench.redraw() }

  async function contentsFor(job: Job, ticks: Ticks, news: Fresh | undefined): Promise<Contents> {
    const { doc } = store, { pictures } = store.toSave(), staff = await loadStaffParts()
    const contents: Contents = contentsOf(ticks, doc, news, staff, () => projectAfter(doc, pictures, job, piecesIn(contents)))
    return contents
  }
  function start(ticks: Ticks, news: Fresh | undefined): void {
    void work.start(job => contentsFor(job, ticks, news), news).then(() => {
      if (!work.done()) return
      const { mobiles, ask } = ticks // what was new is not new any more
      picked = { mobiles, ask }
      isOver = false
      bench.redraw()
    })
  }

  /** The size of every entry, also of those without a tick. They come a moment later, and until then their place is empty. */
  function sizes(ticks: Ticks, news: Fresh | undefined): Partial<Record<Entry, number>> {
    const { people, office, settings, given } = store.doc
    const of = [people, office, settings, given, ticks.onlyNew, ticks.mobiles, store.view.lang]
    if (known && of.every((one, i) => one === known!.of[i])) return known.sizes ?? {}
    known?.stop.abort()
    const mine = known = { of, stop: new AbortController() } as NonNullable<typeof known>, job = store.job({ signal: mine.stop.signal })
    const all = Object.fromEntries(ENTRIES.map(entry => [entry, true])) as Record<Entry, true>
    const made = contentsFor(job, { ...ticks, ...all, poster: canHavePoster(store.doc) }, news).then(contents => sizesOf(job, contents))
    made.then(found => {
      mine.sizes = found
      if (known === mine) bench.redraw()
    }, () => {}) // the sheet works without them, and a real failure shows when the files are made
    return {}
  }

  /** The staff page alone, to look at it before the others do. */
  const see = ({ mobiles, ask }: Ticks): void => void bench.saver.save(async job => {
    const { settings: { colour, second, greeting: { shape } } } = store.doc, { parts, fonts } = await loadStaffParts()
    const name = `${FILE_NAMES[job.language].page}.html`
    const data = await everyonePage(job, parts, { colour, second, mobiles, ask, fonts, shape, until: offeredUntil(store.coming()) })
    note(both(t => t.sheets.handout.page.seen(name)))
    return { name, data }
  })

  function choose(person: Person): Inside[] {
    const news = fresh(), ticks = ticksNow(news), isNew = ticks.onlyNew && !!news
    const { doc, view: { lang } } = store, { people } = doc, t = words().sheets.handout, size = sizes(ticks, news)
    const context: Context = { bench, person, ticks, pick, news: isNew ? news : undefined, size, lang }
    const wrong = countOf(store.problems()).fix, mine = (Object.keys(size) as Entry[]).filter(entry => ticks[entry])
    const isKnown = ENTRIES.every(entry => !ticks[entry] || size[entry] !== undefined)
    const samples = samplesIn(store), total = isKnown && mine.length > 0 && t.size(megabytes(mine.reduce((sum, entry) => sum + size[entry]!, 0)))
    return [
      h('header', {}, h('div', {}, h('h2', {}, t.h), h('p', {}, t.sub)), closeButton(close)),
      news && h('div', { class: 'd-which' }, choice('d-which', t.which,
        [['new', t.onlyNew], ['all', t.everyone(people.length)]], isNew ? 'new' : 'all',
        of => { picked = {}; pick({ onlyNew: of === 'new' }) })),
      h('div', { class: 'd-gives' },
        h('div', {}, pageEntry(context, () => see(ticks)), entry(context, 'project', t.project.f, [t.project.p], t.project.where)),
        h('div', {}, ...printed(context), OPEN.certificate && certificates(context))),
      h('fieldset', { class: 'd-also' }, h('legend', {}, t.also.h),
        ...(['poster', 'contacts', 'list'] as const).filter(entry => entry !== 'poster' || canHavePoster(doc))
          .map(entry => h('label', {}, tickOf(context, entry), nameOfEntry(bench, entry)[1]))),
      h('footer', {},
        h('div', {},
          // Whoever tries the page with these two alone knows it. Beside real colleagues they would go to the print shop.
          !!samples && !samples.isAll && h('p', {}, h('b', {}, samples.who), ' ', link('samples-gone-too', samples.remove, () => {
            removeSamples(store)
            document.querySelector<HTMLElement>('[data-key=go]')?.focus()
          })),
          !doc.office.officeAr && !doc.office.officeEn && h('p', {}, h('b', {}, t.noName), ' ',
            link('add-name', t.addName, () => store.show({ slip: 'look' }))),
          wrong > 0 && h('p', {}, h('b', { class: 'wrong' }, t.stillToFix(wrong)), ' ', t.without, ' ',
            link('fix-first', t.fixFirst, () => bench.others.frame().nextProblem()))),
        h('button', {
          class: 'button main d-go', 'data-key': 'go', disabled: !ENTRIES.some(entry => ticks[entry]), onclick: () => start(ticks, news),
        }, icon('get'), t.go, total && h('span', {}, total))),
    ]
  }

  function progress(person: Person): Inside[] {
    const { lang } = store.view, t = words().sheets, now = work.now(), step = now?.step, size = known?.sizes ?? {}
    const made = ENTRIES.filter(entry => now?.contents[entry]), column = (...of: Entry[]): HTMLElement =>
      h('div', {}, ...of.filter(entry => made.includes(entry)).map(entry => h('section', { class: 'd-give' },
        artOf(bench, entry, next(store.doc.people, person)), ...nameLines({ size, lang }, entry, nameOfEntry(bench, entry)),
        progressOf(work, entry, lang))))
    return [
      h('header', {},
        h('div', {}, h('h2', {}, t.making.h), h('p', {}, step ? making(step)[lang] : t.making.waiting)), closeButton(close)),
      h('div', { class: 'd-gives' }, 
        column('page', 'project', 'contacts', 'list'),
        column('cards', 'poster', 'greetings', 'folders', 'certificates')),
      h('footer', {},
        h('p', {}, t.making.note), h('button', { class: 'button', 'data-key': 'stop-all', onclick: work.stop }, t.making.stop)),
    ]
  }

  const close = (): void => store.show({ sheet: undefined })
  /** The office is still the one whose files are ready. */
  const isStill = (): boolean => {
    const done = work.done(), { people, office, settings } = store.doc
    return !!done && !isOver && done.doc.people === people && done.doc.office === office && done.doc.settings === settings
  }
  return {
    work,
    close,
    place: () => (work.now() ? 'making' : isStill() ? 'ready' : 'handout'),
    draw(sheet, person) {
      const { sheet: asked } = store.view, done = work.done()
      const inside = asked === 'making' && work.now() ? progress(person)
        : asked === 'ready' && done ? readySheet(bench, done, close, () => { isOver = true; store.show({ sheet: 'handout' }) })
        : choose(person)
      fill(sheet, ...inside)
    },
  }
}

const ENTRIES: Entry[] = ['page', 'cards', 'poster', 'greetings', 'folders', 'certificates', 'project', 'contacts', 'list']
const megabytes = (bytes: number): number => {
  const mb = bytes / 1e6
  return mb < 9.95 ? Math.max(0.1, Math.round(mb * 10) / 10) : Math.round(mb)
}
/** Whose pieces are drawn beside an entry: the chosen person and the next ones, or those who are new. */
function next(people: Person[], person: Person, only?: string[]): Person[] {
  const some = only?.length ? people.filter(({ id }) => only.includes(id)) : people, at = Math.max(some.indexOf(person), 0)
  return [0, 1, 2].slice(0, some.length).map(n => some[(at + n) % some.length]!)
}

// ---- one entry

type Context = {
  bench: Bench; person: Person; ticks: Ticks; pick(next: Partial<Ticks>): void
  /** Only while what is new is asked for. */
  news: Fresh | undefined
  size: Partial<Record<Entry, number>>; lang: 'ar' | 'en'
}

const tickOf = ({ ticks, pick }: Context, entry: Entry, label?: string, disabled = false): HTMLElement => h('input', {
  type: 'checkbox', checked: ticks[entry], disabled, 'aria-label': label, 'data-key': `give-${entry}`,
  onchange: event => pick({ [entry]: (event.currentTarget as HTMLInputElement).checked }),
})

/** What the entry is called: for whom it is, and what it is. */
function nameOfEntry({ store }: Bench, entry: Entry): [string, string] {
  const t = words().sheets.handout, { people } = store.doc
  switch (entry) {
    case 'poster': return OPEN.letters ? [t.cards.h, t.also.poster] : ['', '']
    case 'contacts': case 'list': return [t.project.h, t.also[entry]]
    case 'greetings': return [t.greetings.h, t.greetings.f(words().slips.greeting.occasions[store.coming().day])]
    case 'folders': return [t.folders.h, t.folders.f(people.length)]
    case 'certificates': return OPEN.certificate ? [t.certificates.h, t.certificates.f] : ['', '']
    default: return [t[entry].h, t[entry].f]
  }
}
function nameLines(
  { size, lang }: Pick<Context, 'size' | 'lang'>, entry: Entry, [who, what]: [string, string], tick?: HTMLElement,
): HTMLElement[] {
  const bytes = size[entry]
  return [
    h('h3', {}, who, tick && h('label', { class: 'd-tick' }, tick)),
    h('p', { class: 'd-what' }, h('bdi', {}, what), bytes !== undefined && comma(lang),
      bytes !== undefined && h('bdi', { class: 'd-size' }, words().sheets.handout.size(megabytes(bytes)))),
  ]
}

function entry(context: Context, id: Entry, what: string, lines: Inside[], where: string, ...more: Inside[]): HTMLElement {
  const { bench, person, lang, news } = context, [who] = nameOfEntry(bench, id), isNothing = isUnneeded(context, id)
  const only = news && (id === 'folders' ? foldersFor(news) : PIECE[id] && news[PIECE[id]])
  return h('section', { class: 'd-give', 'aria-label': who },
    artOf(bench, id, next(bench.store.doc.people, person, only)),
    ...nameLines(isNothing ? { size: {}, lang } : context, id, [who, what], tickOf(context, id, what, isNothing)),
    ...(isNothing ? [h('p', {}, words().sheets.handout.newNone)] : lines.map(line => line && h('p', {}, line))),
    !isNothing && h('p', { class: `hint${id === 'page' ? ' d-under' : ''}` }, where),
    ...more)
}
const PIECE: Partial<Record<Entry, Piece>> = { cards: 'card', greetings: 'greeting' }
const isUnneeded = ({ news }: Context, id: Entry): boolean =>
  !!news && (id === 'folders' ? !foldersFor(news).length : !!PIECE[id] && !news[PIECE[id]].length)

/** Who needs this piece again, and why: "Amal Al-Zajjaj, new; Yousef Al-Attar, new job title". */
function whoIsNew({ bench: { store }, news, lang }: Context, piece: Piece): Inside {
  const { people, given } = store.doc, t = words(), ids = news?.[piece] ?? []
  if (!news || !ids.length) return false
  if (ids.length === people.length) return h('b', {}, t.sheets.handout.newAll)
  const printed: string[] = ['new', 'languages', 'letters', ...fieldsIn(store.designs().filter(({ kind }: Design) => kind === piece))]
  const changed = changedSince(people, given?.[piece]?.people ?? []).filter(({ person }) => ids.includes(person.id))
  const MOST = 5, parts = changed.slice(0, MOST).flatMap(({ person, what }, i): Inside[] => [
    i > 0 && (lang === 'ar' ? '؛ ' : '; '), h('b', {}, nameOf(person, lang)), comma(lang),
    changedIn(what.filter(one => printed.includes(one)))[lang],
  ])
  return h('span', {}, ...parts, changed.length > MOST && ` ${t.columns.more(changed.length - MOST)}`)
}

function printed(context: Context): HTMLElement[] {
  const { bench: { store }, news, lang } = context, { people, settings } = store.doc, t = words().sheets.handout
  const picture = store.designs().find(({ kind, part }) => kind === 'greeting' && part === settings.greeting.shape)!
  const { w, h: high } = store.designs().find(({ kind }) => kind === 'card')!, round = (n: number): number => Math.round(n * 10) / 10
  const cards = news ? news.card.length : people.length, greetings = news ? news.greeting.length : people.length
  const folders = news ? foldersFor(news).length : people.length, given = givenTo(people, store.doc.given)
  const last = (piece: Piece): Inside => given?.[piece] && hint(t.last(written(given[piece].day, lang)))
  const isTooMuch = innerWidth < 700 && people.length > 100
  return [
    entry(context, 'cards', t.cards.f, [whoIsNew(context, 'card'), t.cards.p(cards, round(w), round(high), settings.card.exact ?? false)],
      t.cards.where, last('card')),
    entry(context, 'greetings', nameOfEntry(context.bench, 'greetings')[1],
      [whoIsNew(context, 'greeting'), t.greetings.p(greetings, picture.w, picture.h)],
      t.greetings.where, last('greeting')),
    entry(context, 'folders', t.folders.f(folders), [t.folders.p, isTooMuch && h('b', {}, t.folders.phone)], t.folders.where),
  ]
}

/** Only there when somebody is ticked. A certificate without the name of the course is not made, and nothing else has to wait for it. */
function certificates(context: Context): HTMLElement | false {
  if (!OPEN.certificate) return false
  const { bench: { store }, lang, person } = context, { doc } = store
  const n = ticked(doc.people, doc.settings).length, t = words().sheets.handout.certificates
  if (!n) return false
  if (canHaveCertificates(doc)) return entry(context, 'certificates', t.f, [t.p(n)], t.where)
  return h('section', { class: 'd-give', 'aria-label': t.h },
    artOf(context.bench, 'certificates', next(doc.people, person)),
    ...nameLines({ size: {}, lang }, 'certificates', [t.h, t.f], tickOf(context, 'certificates', t.f, true)),
    h('p', {}, link('to-course', words().slips.certificate.missing, () => store.show({ tab: 'certificate' }))))
}

function pageEntry(context: Context, see: () => void): HTMLElement {
  const { ticks, pick, news, bench } = context, { doc } = bench.store, t = words().sheets.handout.page
  const left = phonesLeftOut(doc.people, doc.office).length
  const numbers = (isIn: boolean, name: string, note: string): HTMLElement => h('label', { class: 'radio' },
    h('input', {
      type: 'radio', name: 'd-mobiles', checked: ticks.mobiles === isIn, 'data-key': `mobiles-${isIn}`,
      onchange: () => pick({ mobiles: isIn }),
    }),
    h('b', {}, name), h('small', {}, note))
  return entry(context, 'page', t.f, [t.p], news ? t.again : t.where,
    h('fieldset', { class: 'd-numbers' }, h('legend', {}, t.mobiles),
      numbers(false, t.leaveOut, left ? `${t.leaveOutNote} ${t.phonesOut(left)}` : t.leaveOutNote), numbers(true, t.putIn, t.putInNote)),
    hint(leadsToPhotos(bench.store.job()) ? t.neverNumbers : t.never),
    h('div', { class: 'd-asks' },
      h('label', { class: 'field' }, t.asks, h('input', {
        class: 'input', type: 'email', dir: 'ltr', value: ticks.ask, 'data-key': 'ask', ontext: (ask: string) => pick({ ask }),
      })),
      h('button', { class: 'button lean', 'data-key': 'see', onclick: see }, t.see)))
}
