// The paper: the name of the page, its promise, and the list with everything that can be done in it. What is open in the list, a box
// below a row or a form, is known only here. Everything else comes from the store.
import {
  accept, checkPeople, FIELDS, fieldsIn, find, nameOf, newId, nextToFix, samplePictures, shortenAll,
  tidyAll, TROUBLE, type Both, type Field, type Person, type Problem,
} from '../../lib/index.ts'
import type { MountFrame, View } from '../contract.ts'
import { both, escape, fill, h, isTyping, note, ROOMY, words, type Inside } from '../dom.ts'
import { removeSamples, samplesIn } from '../samples.ts'
import { ownOf, paperOf, SAMPLE } from '../store.ts'
import { TEXTS } from '../texts.ts'
import { withFix } from './box.ts'
import { mountBring } from './bring.ts'
import { chooser, filesIn, PHOTOS } from './files-in.ts'
import { fixBox, typedIn, type Draft } from './fix-box.ts'
import { brand, headOf, promise, source, wholeLines } from './head.ts'
import { addRow, mountList } from './list.ts'
import { hasName, newPerson, personForm, tidyForm } from './person-form.ts'
import { phoneBar } from './phone-bar.ts'
import { isImage } from './photo-step.ts'
import { nobodyFound, searchHead } from './search.ts'
import { chosenOnes, isTicking, ticksHead, toggle } from './ticks.ts'
import { troubleBox, type Trouble } from './trouble.ts'
import { mountWindows, openMenu } from './windows.ts'

/** What is open in the list, with everything that was typed into it so far. */
type Open =
  | { does: 'fix'; problem: Problem; last: boolean; draft: Draft } // last: no other mistake follows
  | { does: 'edit'; person: string; draft: Omit<Person, 'id'>; before: string }
  | { does: 'add'; draft: Omit<Person, 'id'> }
const whoseIs = (open: Open): string | undefined =>
  (open.does === 'fix' ? open.problem.person : open.does === 'edit' ? open.person : undefined)

const BELOW = ['phone', 'ext', 'email', 'deptAr', 'deptEn']

export const mountFrame: MountFrame = (paper, store, others) => {
  let open: Open | undefined, box: { for: unknown[]; element: HTMLElement } | undefined, shown: View = store.view
  let typed: string | undefined             // into the search, or nothing while nobody searches
  let trouble: Trouble | undefined
  let heldKey: string | undefined           // the control of the box that has lost the focus because the box is drawn anew
  let after: string | undefined             // where "6 to fix" goes on: the row that was pressed, or where it stopped last

  const strip = h('div', { class: 'f-strip' }), above = h('div', { class: 'f-above' }), below = h('div', { class: 'f-below' })
  const files = chooser(), bar = phoneBar(store, others), windows = mountWindows(store), roomy = matchMedia(ROOMY)
  const menu = openMenu(store, others, how => bring(how), () => draw())
  const bringing = mountBring(store, {
    choose: files.choose,
    trouble(what) {
      trouble = what
      store.show({ tab: 'all', place: 'list' })
      draw()
      scrollTo(0, 0)
      paper.querySelector<HTMLElement>('.f-trouble h1')!.focus()
    },
    typeFirst,
    draw: () => draw(),
  })
  const list = mountList(store, {
    choose(id) {
      const problem = problemOf(id)
      after = id
      if (open && whoseIs(open) === id) return
      if (problem && !isTicking(store)) openFix(problem)
      else walk(id)
    },
    walk,
    enter: id => {
      const problem = problemOf(id)
      if (problem && !isTicking(store)) openFix(problem)
      else openPerson(id)
    },
    edit: id => openPerson(id),
    tick(id) {
      walk(id)
      toggle(store, id)
    },
  })

  const problemOf = (id: string): Problem | undefined => {
    const own = store.problems().filter(({ person, field }) => person === id && FIELDS.includes(field as Field))
    return own.find(({ sure }) => sure) ?? own[0]
  }
  const isPhoto = (one: Open): one is Open & { does: 'fix' } => one.does === 'fix' && one.problem.code.startsWith('photo.')

  // ---- what is open in the list

  /** Opens something in the place of what was open. What somebody has typed there is kept: it goes into the list, with "Undo". */
  function put(next: Open | undefined): void {
    const old = open
    open = next
    box = undefined
    if (old) keepTyped(old)
  }
  function keepTyped(old: Open): void {
    if (old.does === 'fix') {
      const next = typedIn(old.problem, old.draft, store)
      if (next) store.change({ people: next }, both(t => t.notes.saved))
    } else if (old.does === 'edit') {
      if (JSON.stringify(old.draft) !== old.before && hasName(old.draft)) store.change({ people: withForm(old) }, both(t => t.notes.saved))
    } else if (hasName(old.draft)) add(old)
  }
  /** Nothing of it is kept. */
  function shut(): void {
    open = box = undefined
    draw()
    toRow(store.view.person)
  }
  function toRow(id: string, bringing = true): void {
    const row = list.row(id)
    row?.focus({ preventScroll: true })
    if (bringing) row?.scrollIntoView({ block: 'nearest' })
    if (!row) paper.querySelector<HTMLElement>('.f-note button, [data-key=add-row]')?.focus()
  }
  const isSeen = (element: HTMLElement): boolean => {
    const { top, bottom } = element.getBoundingClientRect()
    const room = roomy.matches ? list.place.getBoundingClientRect() : { top: 0, bottom: innerHeight }
    return bottom > room.top && top < room.bottom
  }
  /** Brings the whole box into sight, or at least its beginning with the row above it, and puts the cursor into its first field. */
  function toBox(find = 'input, .button.main'): void {
    const { element } = box ?? {}, control = element?.querySelector<HTMLElement>(find)
    control?.focus({ preventScroll: true })
    element?.scrollIntoView({ block: 'nearest' })
    const row = open && whoseIs(open)
    if (row) list.row(row)?.scrollIntoView({ block: 'nearest' })
    if (control instanceof HTMLInputElement) control.setSelectionRange(control.value.length, control.value.length) // all of them hold text
  }

  function walk(id: string): void {
    put(undefined)
    store.show({ person: id })
    draw()
    toRow(id)
  }
  /** problems: everything that is wrong now. Right after a change the store does not know it yet. */
  function openFix(problem: Problem, problems = store.problems()): void {
    const person = problem.person!, others = problems.filter(one => one.person !== person || one.field !== problem.field)
    if (typed !== undefined && !find(store.doc.people, typed).some(({ id }) => id === person)) typed = undefined
    put({ does: 'fix', problem, last: !nextToFix(others, store.doc.people, person), draft: new Map() })
    after = person
    store.show({ person })
    draw()
    toBox()
  }
  function openPerson(id: string, field?: Field): void {
    const person = store.doc.people.find(one => one.id === id)
    if (!person) return
    const { id: _, ...draft } = person
    typed = undefined
    put({ does: 'edit', person: id, draft, before: JSON.stringify(draft) })
    store.show({ person: id, ...(isTicking(store) || paperOf(store.view) !== 'list' ? { tab: 'all' as const } : {}), place: 'list' })
    draw()
    toBox(field && field !== 'photo' ? `[data-key=form-${field}]` : field ? '[data-key=form-photo]' : undefined)
  }
  function openNew(name = ''): void {
    typed = undefined
    put({ does: 'add', draft: newPerson(ownOf(store.doc).people, name) })
    store.show({ tab: 'all', place: 'list' })
    draw()
    toBox()
  }
  function typeFirst(): void {
    if (store.doc.sample) store.change(ownOf(store.doc))
    openNew()
  }

  // ---- mistakes

  /** What is wrong with the list now. The store says it a moment later, and by then the next box is open. */
  function problemsIn(people: Person[]): Problem[] {
    const { office, sample } = store.doc
    return checkPeople(people, {
      shown: fieldsIn(store.designs()),
      sample,
      ...(office.home && { home: office.home }),
      hasPicture: name => store.pictures.has(name),
      pages: person => store.pages(person).filter(({ design: { only } }) => !only || only.includes(person.id)).map(({ page }) => page),
    })
  }
  function save(problem: Problem, people: Person[]): void {
    const { person: id, field, code } = problem, left = problemsIn(people), changed = people !== store.doc.people
    const at = left.findIndex(one => one.person === id && one.field === field && one.code === code)
    const same = left.find(one => one.person === id && one.field === field && one.sure === problem.sure && one.code !== 'person.twice')
    open = box = undefined
    if (changed && same) { // it is still wrong, and the box says what it is now
      store.change({ people })
      return openFix(same, left)
    }
    if (changed) store.change({ people }, both(t => t.notes.fixed))
    // Whoever leaves a mistake as it is goes on: to the ones after it, and then to the next person. Else two mistakes of one person would
    // lead to each other for ever.
    const more = left.find((one, i) => one.person === id && one.sure && one !== same && (changed || i > at))
    const next = more ?? nextToFix(left, people, id)
    if (next && (changed || more || next.person !== id)) goTo(next, left)
    else shut()
  }
  function nextProblem(): void {
    const next = nextToFix(store.problems(), store.doc.people, after)
    if (next) goTo(next)
  }
  function goTo(problem: Problem, problems = store.problems()): void {
    typed = undefined
    if (isTicking(store) || store.view.place !== 'list' || store.view.paper !== 'list') store.show({ tab: 'all', place: 'list' })
    if (problem.person) {
      if (paperOf(store.view) !== 'list') store.show({ tab: 'all', place: 'list' })
      return openFix(problem, problems)
    }
    // One mistake in most of the list. It has no row, and its line stands above the list.
    after = undefined
    put(undefined)
    store.show({ tab: 'all', place: 'list' })
    draw()
    const line = above.querySelector<HTMLElement>('.f-whole button') ?? above.querySelector<HTMLElement>('.f-whole')
    line?.focus()
    line?.scrollIntoView({ block: 'nearest' })
  }
  function choosePhoto(done: (name: string) => void): void {
    files.choose(PHOTOS, false, ([file]) => file && void readPhoto(file, done))
  }
  async function readPhoto(file: File, done: (name: string) => void): Promise<void> {
    try { done(await store.putPicture(file, 'photo')) } catch {
      const { label, reason } = TROUBLE.photo(file.name)
      note({ ar: `${label.ar} ${reason.ar}`, en: `${label.en} ${reason.en}` })
    }
  }

  // ---- people

  /**
   * Everybody, with this person as the form says. Whatever hangs on the old name goes with it, as in the box. What nobody has touched in
   * the form stays as the list has it now, because another tab may have changed it in the meantime.
   */
  function withForm({ person: id, draft, before }: Open & { does: 'edit' }): Person[] {
    const now = tidyForm(draft, id), then = JSON.parse(before) as Omit<Person, 'id'>
    const isTouched = (key: keyof typeof then): boolean => draft[key] !== then[key]
    const people = withFix(store.doc.people, FIELDS.filter(isTouched).map(field => ({ person: id, field, value: now[field] ?? '' })))
    return people.map(person => {
      if (person.id !== id) return person
      const { version, smaller, ...rest } = person
      const chosen = { version: isTouched('version') ? now.version : version, smaller: isTouched('smaller') ? now.smaller : smaller }
      return { ...rest, ...(chosen.version && { version: chosen.version }), ...(chosen.smaller && { smaller: chosen.smaller }) }
    })
  }
  const says = (what: 'added' | 'removed', person: Person): Both =>
    ({ ar: TEXTS.ar.notes[what](nameOf(person, 'ar')), en: TEXTS.en.notes[what](nameOf(person, 'en')) })
  function add({ draft }: Open & { does: 'add' }): string {
    const { people } = store.doc, id = newId(people), person = tidyForm(draft, id)
    store.change({ people: [...people, person] })
    store.show({ person: id })
    note(says('added', person), { label: both(t => t.notes.only), act: () => others.desk().handOut(id) })
    return id
  }
  function remove(id: string): void {
    const { people } = store.doc, gone = people.find(person => person.id === id)!
    open = box = undefined
    store.change({ people: people.filter(person => person !== gone) }, says('removed', gone))
    shut()
  }

  /** Below our invented people: whoever they are, and the button that takes them away. */
  function sampleNote(): HTMLElement | false {
    const samples = samplesIn(store)
    return !!samples && h('div', { class: 'f-note' },
      h('p', {}, samples.who), h('button', { class: 'button', 'data-key': 'samples-gone', onclick: withoutSamples }, samples.remove))
  }
  function withoutSamples(): void {
    put(undefined)
    removeSamples(store)
    const { people, office } = store.doc
    if (people.length && !office.officeAr && !office.officeEn) store.show({ slip: 'look' }) // their company has left, and the own one has no name yet
    else toRow(store.view.person)
  }

  // ---- a list comes in

  function bring(how: 'paste' | 'file' | 'photos' | 'saved' = 'paste'): void {
    put(undefined)
    bringing.start(how)
  }
  const letGo = h('div', { class: 'f-let-go', hidden: true, 'aria-hidden': 'true' })
  document.addEventListener('paste', event => {
    const { clipboardData: data } = event, isOurs = (event.target as Element).matches?.('.f-catch')
    if (!data || event.defaultPrevented || document.querySelector('dialog[open]') || (isTyping() && !isOurs)) return
    const text = data.getData('text/plain'), pasted = [...data.files]
    if (!text.trim() && !pasted.length) return
    event.preventDefault()
    put(undefined)
    trouble = undefined
    if (text.trim()) void bringing.receiveText(text) // Excel puts a picture of the cells beside them, and nobody wants that one
    else void bringing.receive(pasted)
  })
  const isFile = ({ defaultPrevented, dataTransfer }: DragEvent): boolean =>
    !defaultPrevented && [...dataTransfer?.items ?? []].some(({ kind }) => kind === 'file')
  let leaving = 0
  document.addEventListener('dragover', event => {
    letGo.hidden = !isFile(event)
    clearTimeout(leaving)
    if (letGo.hidden) return
    event.preventDefault()
    letGo.textContent = words().bring.letGo
    leaving = setTimeout(() => { letGo.hidden = true }, 300) // it comes again and again as long as the file is over the page
  })
  document.addEventListener('drop', event => {
    letGo.hidden = true
    if (!isFile(event)) return
    event.preventDefault()
    const waiting = open
    void filesIn(event.dataTransfer!).then(dropped => {
      const [first] = dropped
      const isOne = dropped.length === 1 && first && isImage(first)
      if (isOne && waiting && isPhoto(waiting)) return readPhoto(first, name => givePhoto(waiting, name))
      put(undefined)
      trouble = undefined
      return bringing.receive(dropped)
    })
  })
  const givePhoto = ({ problem }: Open & { does: 'fix' }, name: string): void =>
    save(problem, withFix(store.doc.people, [{ person: problem.person!, field: 'photo', value: name }]))

  // ---- drawing

  const size = (): 'wide' | 'slim' | 'phone' => (!roomy.matches ? 'phone' : paperOf(store.view) === 'list' ? 'wide' : 'slim')

  /** The columns that somebody has something in. */
  function columns(): Field[] {
    const { people } = store.doc, { lang } = store.view, has = (field: Field): boolean => people.some(person => person[field])
    // Below the mobile number stands what is wrong and has no column of its own.
    const extra = store.problems().some(({ person, field, sure }) => person && sure && BELOW.includes(field))
    const names = (lang === 'ar' ? ['nameAr', 'nameEn'] as const : ['nameEn', 'nameAr'] as const).filter(has)
    return [
      ...(['number', 'photo'] as const).filter(has),
      ...(names.length ? names : [lang === 'ar' ? 'nameAr' as const : 'nameEn' as const]),
      ...(has('mobile') || extra ? ['mobile' as const] : []),
    ]
  }

  /** The box that is open. It is drawn again only when it says something else, so nobody loses a letter that is half typed. */
  function boxNow(): HTMLElement | undefined {
    if (!open) return undefined
    const now = open, about = [now, store.view.lang, store.pictures.size]
    if (box?.for.every((one, i) => one === about[i])) return box.element
    // The new one is put there as it is, with its own fields. So the old one lets go of the focus, and draw() gives it to the new one.
    const held = document.activeElement as HTMLElement
    if (held.closest('.f-box')) {
      heldKey = held.dataset.key
      held.blur()
    }
    const element = now.does === 'fix' ? fix(now) : form(now)
    box = { for: about, element }
    return element
  }
  function fix(now: Open & { does: 'fix' }): HTMLElement {
    const { problem, draft, last } = now
    return fixBox(problem, draft, last, store, {
      save: people => save(problem, people),
      choosePhoto: () => choosePhoto(name => givePhoto(now, name)),
    })
  }
  function form(now: Open & { does: 'edit' | 'add' }): HTMLElement {
    return personForm(now.draft, store, {
      save(_, another) {
        open = box = undefined
        if (now.does === 'edit') {
          const changed = JSON.stringify(now.draft) !== now.before
          if (changed) store.change({ people: withForm(now) }, both(t => t.notes.saved))
          return shut()
        }
        const id = add(now)
        if (another) return openNew()
        draw()
        toRow(id)
      },
      cancel: shut,
      remove: () => { if (now.does === 'edit') remove(now.person) },
      choosePhoto: () => choosePhoto(name => {
        now.draft.photo = name
        box = undefined
        draw()
        paper.querySelector<HTMLElement>('[data-key=form-photo]')?.focus()
      }),
    }, now.does === 'edit' ? now.person : undefined)
  }

  function headNow(found: Person[]): HTMLElement {
    const startSearch = (): void => {
      typed = ''
      draw()
      paper.querySelector<HTMLElement>('[data-key=search]')!.focus()
    }
    if (typed !== undefined) return searchHead(typed, found.length, searchActs)
    if (isTicking(store)) return ticksHead(store, startSearch)
    return headOf(store, size() !== 'wide', size() !== 'slim', { next: nextProblem, add: () => openNew(), find: startSearch })
  }
  const searchActs = {
    type(now: string) {
      typed = now
      draw()
    },
    close() {
      typed = undefined
      draw()
      paper.querySelector<HTMLElement>('[data-key=find]')?.focus()
    },
    add: () => openNew(typed),
    toList() {
      const [first] = find(store.doc.people, typed ?? '')
      if (first) walk(first.id)
    },
  }

  /** While a box or a form is open it gets this room, else its buttons end up below the window. */
  function lines(): HTMLElement[] {
    if (isTicking(store) || typed !== undefined || open) return []
    return wholeLines(store, size() === 'wide' ? 2 : 1, (does, problem) => {
      const { people } = store.doc
      if (does === 'again') bring('paste')
      else if (does === 'photos') bring('photos')
      else if (does === 'language') store.show({ tab: 'signature' })
      else {
        store.change({ people: { shorten: shortenAll, tidy: tidyAll, keep: accept }[does](people, problem) }, both(t => t.notes.fixed))
        toRow(store.view.person)
      }
    })
  }

  function emptyList(): HTMLElement {
    const { empty } = words()
    return h('div', { class: 'f-bars' }, h('div', { class: 'f-note' },
      h('h2', { tabindex: -1 }, empty.h),
      h('p', {}, empty.p),
      h('div', { class: 'f-do' },
        h('button', { class: 'link', 'data-key': 'empty-type', onclick: () => openNew() }, empty.typeFirst),
        h('button', {
          class: 'link', 'data-key': 'empty-back', onclick: async () => store.open(SAMPLE, await samplePictures()),
        }, empty.back))))
  }

  function headings(shown: Field[]): HTMLElement {
    const { headings: names } = words()
    return h('div', { class: 'f-columns', 'aria-hidden': 'true' },
      ...shown.map(field => h('span', { class: `f-to-${field}` }, names[field as keyof typeof names])))
  }

  function draw(): void {
    const { view, doc: { people } } = store, isBringing = view.paper === 'bring', wide = size() === 'wide'
    paper.dataset.size = size()
    paper.toggleAttribute('data-box', !!open)
    const top = brand(store, isBringing || (size() === 'slim' && !trouble), menu.toggle, menu.isOpen())
    others.desk().strip(strip)
    bar.draw()
    windows.draw()
    escape('box', open && !isBringing && shut)
    escape('search', typed !== undefined && !isBringing && searchActs.close)
    escape('trouble', trouble && !isBringing && closeTrouble)
    if (isBringing) return fill(paper, top, menu.view(), ...bringing.inside())

    const found = typed === undefined ? people : find(people, typed), shown = columns(), element = boxNow()
    const greeting: Inside = trouble
      ? troubleBox(trouble, { paste: () => bring('paste'), choose: () => bring('file'), close: closeTrouble })
      : size() !== 'slim' && promise({
        paste: () => bring('paste'), open: () => bring('file'), how: () => store.show({ sheet: 'privacy' }),
      })
    fill(above, headNow(found), ...lines(), wide && people.length > 0 && headings(shown))
    if (people.length || open) {
      const whose = open && whoseIs(open)
      const isNew = open?.does === 'add', hasBox = element && !isTicking(store) && (isNew || found.some(({ id }) => id === whose))
      const nobody = typed !== undefined && !found.length && nobodyFound(typed, searchActs)
      list.place.style.setProperty('--columns', tracks(shown))
      above.style.setProperty('--columns', tracks(shown))
      list.draw({
        people: found, columns: shown, size: size(), ticked: chosenOnes(store),
        below: hasBox ? { ...(whose && { person: whose }), box: element } : undefined,
        end: nobody ? [nobody] : !isNew && typed === undefined && size() !== 'slim' ? [addRow(() => openNew()), sampleNote()] : [],
      })
      fill(below, list.place)
    } else fill(below, emptyList())
    const pieces = view.place === 'list' && !trouble && people.length > 0 && strip
    fill(paper, top, menu.view(), greeting, pieces, above, below, h('footer', { class: 'f-foot pad' }, source('source-below')))
    if (heldKey !== undefined) box?.element.querySelector<HTMLElement>(`[data-key="${heldKey}"]`)?.focus({ preventScroll: true })
    heldKey = undefined
  }
  const closeTrouble = (): void => {
    trouble = undefined
    draw()
    paper.querySelector<HTMLElement>('[data-key=paste]')?.focus()
  }

  /** Every column has its width, and the names share what is left. */
  const tracks = (shown: Field[]): string =>
    shown.map(field => (field.startsWith('name') ? 'minmax(0, 1fr)' : `var(--to-${field})`)).join(' ')

  // ---- what others change

  store.on('view', () => {
    const { person, tab, paper: now } = store.view, old = shown
    shown = store.view
    if (now !== old.paper && now === 'bring') trouble = undefined
    if (now !== old.paper && old.paper === 'bring') bringing.leave()
    // Somebody has gone on to another person or to another part of the page.
    if (open && ((open.does !== 'add' && whoseIs(open) !== person) || (tab !== old.tab && tab === 'certificate'))) put(undefined)
    draw()
  })
  store.on('doc', () => {
    if (open?.does === 'edit' && !store.doc.people.some(({ id }) => id === whoseIs(open!))) open = box = undefined
    draw()
  })
  store.on('problems', () => {
    // One step back, or a change on the desk, has settled what this box is about.
    if (open?.does === 'fix') {
      const { problem: { person, code, field } } = open
      if (!store.problems().some(one => one.person === person && one.code === code && one.field === field)) {
        const held = box?.element.contains(document.activeElement), seen = !!box && isSeen(box.element)
        open = box = undefined
        draw()
        if (held) toRow(store.view.person, seen) // whoever has scrolled on is not pulled back
        return
      }
    }
    draw()
  })
  store.on('pictures', draw)
  roomy.addEventListener('change', draw)

  paper.parentElement!.append(bar.place, files.field, letGo)
  draw()
  return { nextProblem, openPerson, bring, beside: bringing.beside }
}
