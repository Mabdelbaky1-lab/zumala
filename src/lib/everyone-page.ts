// Runs inside the file that everyone gets. The build puts it and the parts of the library that it uses into one script.
// It lays out and draws with the same code as the tool, so a colleague sees what the office saw. It stores nothing.
import { fill, h, type Inside } from '../app/element.ts'
import { circle, icon, marker, type IconName } from '../app/marks.ts'
import {
  browserKit, copy, dataAddress, draw, loadFonts, loadMade, pictureForMail, pngOf, save, type Loaded, type Pictures,
} from './browser.ts'
import { contactCard } from './contact.ts'
import { forPerson, type Phrase, type Shape } from './design.ts'
import type { Handout } from './everyone.ts'
import { fileName } from './files.ts'
import { cutOf, detailsFor } from './handover.ts'
import { linkFor } from './html.ts'
import { layout } from './layout.ts'
import { today } from './occasions.ts'
import type { ImageItem, Page } from './page.ts'
import { detailsOf, nameOf, type Detail, type Person } from './person.ts'
import { readPhone } from './phone.ts'
import { colleagues, EVERYONE as SAY, FIELD_NAMES, namesFound, noName, PROGRAMS, promised, sentence, writeTo, yourGreeting } from './say.ts'
import { signatureOf, type Signature } from './signature.ts'
import { byName, find } from './staff.ts'
import { hasArabic, latinDigits, withoutMarks, type Both, type Lang } from './text.ts'

// An older browser would only fail later, in the middle of a drawing. Now it shows the sentence that stands ready for it.
if (![].toReversed) throw new Error('This browser is too old')

const {
  office, people, signature, greetings, until, mobiles, ask, pictures: inside, addresses, shape: first,
} = JSON.parse(document.getElementById('data')!.textContent!) as Handout
const root = document.documentElement, header = document.querySelector('header')!, main = document.querySelector('main')!
const footer = document.querySelector('footer')!, other = header.querySelector('button')!
let language = root.lang as Lang

const isPhone = matchMedia('(max-width: 699px)'), isNarrow = matchMedia('(max-width: 999px)'), isTouched = matchMedia('(pointer: coarse)')
const pictures: Pictures = new Map(), kit = browserKit(pictures), withoutPictures = { ...kit, picture: () => undefined }
const offered = until && today() > until ? [] : greetings, day = offered[0]?.day
const uses = (field: Detail | Phrase, designs = signature ? [signature] : []) =>
  designs.some(({ layers }) =>
    layers.some(layer =>
      !layer.hidden && layer.kind === 'text' && layer.words.some(word => typeof word !== 'string' && word.field === field)))
const shows = (from: 'logo' | 'photo'): boolean =>
  !!signature?.layers.some(layer => layer.kind === 'picture' && layer.from === from && !layer.hidden)

/** In place of a photo that is only on the web. */
const GREY: Page = {
  kind: 'greeting', unit: 'px', w: 40, h: 50, bleed: 0,
  items: [{ kind: 'shape', id: '', box: { x: 0, y: 0, w: 40, h: 50 }, fill: '#d9dde2', radius: 0 }],
}
/** The fonts are the last thing in the file. On a slow line the names are on the screen long before them. */
const isRead = new Promise<unknown>(done => { document.addEventListener('DOMContentLoaded', done) })
const ready = isRead.then(() => Promise.all([
  loadFonts(offered[0]?.letters),
  ...Object.entries(inside).map(async ([name, { data, inks = {}, ...picture }]) => {
    const loaded = data ? await loadMade(blobFrom(data)) : { image: draw(GREY, pictures, { scale: picture.w / GREY.w }), file: new Blob() }
    const inked = await Promise.all(Object.entries(inks).map(async ([ink, one]) => [ink, await loadMade(blobFrom(one.data))] as const))
    pictures.set(name, { ...loaded, ...picture, inks: new Map<string, Loaded>(inked) })
  }),
]))
function blobFrom(address: string): Blob {
  const [head = '', body = ''] = address.split(','), letters = atob(body)
  return new Blob([Uint8Array.from(letters, letter => letter.charCodeAt(0))], { type: head.slice(5, head.indexOf(';')) })
}

// ---- words and small parts

const say = (key: keyof typeof SAY): string => SAY[key][language]
const said = (text?: Both): string => text?.[language] ?? ''
/** The names of menus stand in <b>. */
const marked = (text: string): Inside[] => text.split(/<b>(.*?)<\/b>/).map((words, i) => (i % 2 ? h('b', {}, words) : words))
const button = (words: string, onclick: () => void, { sign, look = '' }: { sign?: IconName; look?: string } = {}): HTMLButtonElement =>
  h('button', { type: 'button', class: `button ${look}`.trim(), onclick }, sign && icon(sign), words)
/** What a screen reader says when something has happened. */
const status = (): HTMLElement => h('p', { class: 'spoken', role: 'status' })
/** A mail to the person who answers questions, with a ready subject and nothing else. */
const askLink = (): Inside => {
  const link = linkFor(ask?.email ?? '')
  if (!ask || !link?.startsWith('mailto:')) return
  return h('a', { href: `${link}?subject=${encodeURIComponent(say('subject'))}` }, said(writeTo(ask)))
}
const chosen = (words: string): HTMLElement => { const place = h('span', {}, words); marker(place); return place }

/** The two languages, the one on the screen first. Somebody with one name only has it in the first place. */
type Named = { lang: Lang; name: string; title: string }
function bothOf({ nameAr = '', nameEn = '', titleAr = '', titleEn = '' }: Person): Named[] {
  const arabic: Named = { lang: 'ar', name: nameAr, title: titleAr }, english: Named = { lang: 'en', name: nameEn, title: titleEn }
  return (language === 'ar' ? [arabic, english] : [english, arabic]).filter(({ name }) => name)
}

/** The edge of paper that was torn by hand. It is always the same for the same piece. */
function torn(piece: number, isLoose: boolean): string {
  const STEPS = 52
  let last = piece * 48271 + 11
  const chance = (): number => (last = (last * 16807) % 2147483647) / 2147483647
  const edge = (put: (deep: string) => string): string[] => {
    let deep = 4
    return Array.from({ length: STEPS + 1 }, (_, i) => {
      deep = Math.max(0.5, Math.min(9, deep + (chance() - 0.5) * 5))
      return `${((i / STEPS) * 100).toFixed(2)}% ${put(deep.toFixed(1) + 'px')}`
    })
  }
  const top = isLoose ? edge(deep => deep) : ['0 0', '100% 0']
  return `clip-path:polygon(${[...top, ...edge(deep => `calc(100% - ${deep})`).reverse()].join()})`
}

// ---- the page and the way between its two views

/** Who is open stands in the memory of the browser, so the way back of a phone leads to the names and not out of the page. */
type Place = { who?: string } | null
const NOBODY = '' // somebody who is not in the list

/** What somebody has done on the own page. It stays when the language changes and is gone when they leave the page. */
type Mine = {
  who: string
  person: Person
  isListed: boolean
  isChecked: boolean                  // the number was typed to its end, so a mistake in it is told
  copied?: 'mail' | 'text' | undefined
  program: string
  shape?: string
}
/** person: the one from the list. Somebody who is not in it begins with what stood in the field. */
const begin = (who: string, person?: Person): Mine => ({
  who,
  person: person ? { ...person } : { id: who, ...(typed && { [hasArabic(typed) ? 'nameAr' : 'nameEn']: typed }) },
  isListed: !!person,
  isChecked: false,
  program: isPhone.matches ? 'phone' : 'outlook',
})
let mine: Mine | undefined
let typed = '' // in the field above the names

/** Puts the parts into the order in which they are seen, so the keys and a screen reader go the same way. */
let arrange = (): void => {}
/** Moves a part and leaves the focus where it was. */
function move(part: HTMLElement, put: () => void): void {
  const held = document.activeElement
  put()
  if (held instanceof HTMLElement && part.contains(held)) held.focus({ preventScroll: true })
}
isPhone.onchange = isNarrow.onchange = () => arrange()

const open = (who: string): void => { history.pushState({ who } satisfies Place, ''); show(true) }
addEventListener('popstate', () => show(true))

/** isNew: somebody has come from another view. Then the focus goes to where they go on, and a screen reader says where that is. */
function show(isNew = false): void {
  const who = (history.state as Place)?.who, person = people.find(({ id }) => id === who), before = mine?.who
  const { officeAr = '', officeEn = '' } = office
  root.lang = language
  root.dir = language === 'ar' ? 'rtl' : 'ltr'
  document.title = `${(language === 'ar' ? officeAr || officeEn : officeEn || officeAr)}: ${say('title')}`
  other.lang = language === 'ar' ? 'en' : 'ar'
  other.textContent = SAY.language[other.lang as Lang]
  other.before(...[...header.querySelectorAll('b')].sort((a, b) => Number(b.lang === language) - Number(a.lang === language)))
  footer.textContent = say('foot')

  if (person || (who === NOBODY && offered.length)) {
    mine = mine && mine.who === who ? mine : begin(who!, person)
    fill(main, ...own(mine, isNew))
    main.className = 'wide own'
  } else {
    if (mine) typed = ''
    mine = undefined
    fill(main, ...names())
    main.className = 'wide find'
  }
  arrange()
  other.hidden = footer.hidden = false
  root.classList.add('drawn')
  if (!isNew) return
  if (mine) scrollTo(0, 0)
  // Nobody asked for the keyboard of a phone: it would cover the names.
  const field = !isTouched.matches && main.querySelector('input'), row = main.querySelector<HTMLElement>(`[data-key="${before}"]`)
  const next = mine ? undefined : field || row, heading = main.querySelector<HTMLElement>('h1')!
  if (next) next.focus()
  else heading.focus()
}
other.onclick = () => { language = language === 'ar' ? 'en' : 'ar'; show() }

// ---- find your name. A name stands in <bdi>, so that it keeps to the side of its column in whatever direction it is written.

function names(): Inside[] {
  const rows = new Map(byName(people, language).map(person => [person, rowOf(person)] as const)), hasField = people.length > 12
  const count = h('p', { class: 'count', role: 'status' }), paper = h('div', { class: 'paper', onkeydown: walk })
  const search = h('input', {
    id: 'search', autocomplete: 'off', spellcheck: 'false', value: typed, oninput: look,
    onkeydown: event => {
      const buttons = buttonsIn(paper)
      if ((event.key !== 'Enter' && event.key !== 'ArrowDown') || !buttons[0]) return
      event.preventDefault()
      if (event.key === 'Enter' && buttons.length === 1) buttons[0].click()
      else buttons[0].focus()
    },
  })
  function look(): void {
    typed = search.value.trim()
    const found = new Set(find(people, typed)), left = [...rows].filter(([person]) => found.has(person)).map(([, row]) => row)
    count.textContent = said(typed ? namesFound(left.length) : colleagues(left.length))
    paper.setAttribute('style', torn(left.length + 3, false))
    fill(paper, left.length ? h('ul', { role: 'list' }, ...left) : nobody())
  }
  function walk(event: KeyboardEvent): void {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key], all = buttonsIn(paper)
    const at = all.findIndex(row => row === document.activeElement)
    if (!step || at < 0) return
    event.preventDefault()
    if (at + step < 0) search.focus()
    else all[Math.min(at + step, all.length - 1)]!.focus()
  }

  const write = (): Inside => !!offered.length && button(say('write'), () => open(NOBODY))
  const nobody = (): HTMLElement => h('div', { class: 'nobody' },
    h('h2', {}, said(noName(typed))), h('p', {}, say('tryAgain')), h('p', { class: 'ways' }, write(), askLink()))
  const list = h('div', { class: 'names' }, paper)
  const safe = h('div', { class: 'safe' },
    h('p', {}, say(mobiles ? 'safeIn' : 'safe')),
    h('p', {}, say('missing'), ' ', askLink()),
    !hasField && write())
  const head = h('div', { class: 'head' },
    h('h1', { tabindex: -1 }, say('find')),
    !!(signature || day) && h('p', { class: 'lead', id: 'lead' }, said(promised(!!signature, day))),
    hasField && h('label', { for: 'search' }, say('search')),
    hasField && h('div', { class: 'box' }, search, icon('find')),
    count)
  look()
  arrange = () => move(safe, () => (isNarrow.matches ? list.after(safe) : head.append(safe)))
  return [head, list]
}
const buttonsIn = (paper: HTMLElement): HTMLButtonElement[] => [...paper.querySelectorAll<HTMLButtonElement>('li button')]

/** Two rows that read the same: only the address says which one is mine. */
const lookOf = ({ nameAr, nameEn, titleAr, titleEn }: Person): string => JSON.stringify([nameAr, nameEn, titleAr, titleEn])
const isNamesake = (person: Person): boolean => people.filter(other => lookOf(other) === lookOf(person)).length > 1

function rowOf(person: Person): HTMLElement {
  const address = isNamesake(person) && person.email?.split('@')[0]
  const cells = bothOf(person).map(({ lang, name, title }, i) => {
    const below = [title !== '' && h('bdi', {}, title), !i && address && h('bdi', { dir: 'ltr', class: 'whose' }, address)].filter(part => part !== false)
    return h('span', { lang }, h('b', {}, h('bdi', {}, name)), below.length > 0 && h('small', {}, below[0], below.length > 1 && (lang === 'ar' ? '، ' : ', '), below[1]))
  })
  const press = h('button', { type: 'button', 'data-key': person.id, onclick: () => open(person.id) }, ...cells)
  marker(press)
  return h('li', {}, press)
}

// ---- your own page. Somebody who is not in the list writes the name on the greeting.

function own(mine: Mine, isNew: boolean): Inside[] {
  const { person, isListed } = mine
  const steps = !isListed ? fieldsFor(mine) : signature ? mySignature(mine) : h('div', {}, wrongLine())
  const greeting = offered.length ? myGreeting(mine) : undefined
  // The greeting is what people do on a phone. Somebody who writes the name has to do that first.
  arrange = () => {
    if (greeting) move(greeting, () => (isPhone.matches && isListed ? steps.before(greeting) : steps.after(greeting)))
  }
  return [
    h('button', { type: 'button', class: 'back', onclick: () => history.back() }, icon('back'), say('back')),
    isListed ? strip(person, isNew) : h('h1', { tabindex: -1 }, say('write')),
    h('div', { class: 'two' }, steps, greeting ?? h('p', { class: 'hint' }, say('noGreeting'))),
  ]
}
/** Left out when nobody answers questions. */
const wrongLine = (): Inside => {
  const link = askLink()
  return link && h('p', { class: 'hint' }, say('wrong'), ' ', link)
}

/** The own row, torn off the list and marked. */
function strip(person: Person, isNew: boolean): HTMLElement {
  const [one, two] = bothOf(person), { email } = person
  const cell = (heading: HTMLElement, { lang, title }: Named) =>
    h('div', { lang }, heading, title !== '' && h('small', {}, h('bdi', {}, title)))
  const row = h('div', { class: 'row' },
    cell(h('h1', { tabindex: -1 }, h('bdi', {}, one!.name)), one!),
    h('span', { class: isNamesake(person) ? 'mail whose' : 'mail', dir: 'ltr' }, email),
    two ? cell(h('strong', {}, h('bdi', {}, two.name)), two) : h('div'))
  marker(row)
  return h('div', { class: isNew ? 'strip fresh' : 'strip' }, h('div', { class: 'paper', style: torn(Number(person.id), true) }, row))
}

function mySignature(mine: Mine): HTMLElement {
  const { person } = mine
  const page = (): Page => layout(signature!, detailsOf(person, office), addresses ? kit : withoutPictures)
  const finished = (address: (item: ImageItem) => string | undefined): Signature | undefined => {
    const made = signatureOf(page(), address)
    return 'html' in made ? made : undefined
  }

  // The signature stands in a tree of its own, so that nothing of this page changes how it looks.
  const sheet = h('div', { class: 'signature', dir: 'ltr' }), place = h('div', { class: 'sheet', dir: 'ltr' }, sheet)
  const tree = sheet.attachShadow({ mode: 'open' })
  /** On a phone the signature is wider than its place. It gets smaller as a whole, and its lines stay as they will be in the mail. */
  const fit = (): void => {
    const table = tree.querySelector('table')
    if (!table) return
    place.style.flexBasis = `${table.offsetWidth}px`
    const scale = Math.min(1, place.clientWidth / table.offsetWidth)
    sheet.style.transform = `scale(${scale})`
    place.style.height = `${table.offsetHeight * scale}px`
    ring()
  }
  /** A red pencil goes around the number that cannot be right. */
  const ring = (): void => {
    place.querySelector('.around')?.remove()
    if (!problem()) return
    const digits = digitsOf(person.mobile), all = [...tree.querySelectorAll('*')]
    const found = all.findLast(({ textContent }) => digitsOf(textContent).includes(digits))
    if (!found) return
    const words = document.createRange()
    words.selectNodeContents(found)
    const { x, y, width, height } = words.getBoundingClientRect(), from = place.getBoundingClientRect()
    const at = `transform:translate(${x - from.x}px,${y - from.y}px);width:${width}px;height:${height}px`
    const around = h('i', { class: 'around', style: at })
    circle(around, 'phone', person.id)
    place.append(around)
  }
  let count = 0
  const refresh = async (): Promise<void> => {
    const turn = ++count
    await ready
    const seen = new Map(await Promise.all(page().items
      .flatMap(item => (item.kind === 'image' ? [item] : []))
      .map(async item => [cutOf(item), await dataAddress(await pictureForMail(item, pictures))] as const)))
    if (turn !== count) return
    tree.innerHTML = finished(item => seen.get(cutOf(item)))?.html ?? ''
    for (const link of tree.querySelectorAll('a')) { // a preview leads nowhere
      link.tabIndex = -1
      link.style.pointerEvents = 'none'
    }
    copyIt.disabled = copyPlain.disabled = false
    fit()
  }
  new ResizeObserver(fit).observe(place)

  // The own number
  const usual = mobiles && people.find(({ id }) => id === person.id)?.mobile ? 'mobileHintIn' : 'mobileHint'
  const hint = h('p', { class: 'hint', id: 'hint', 'aria-live': 'polite' })
  const mobile = h('input', {
    id: 'mobile', type: 'tel', dir: 'ltr', autocomplete: 'tel', maxlength: 40, value: person.mobile ?? '', 'aria-describedby': 'hint',
    oninput: () => {
      person.mobile = mobile.value
      if (!wrongNumber()) mine.isChecked = false // while somebody is still typing, only a mistake that was put right is noticed
      mine.copied = undefined
      tell()
      void refresh()
    },
    onchange: () => { mine.isChecked = true; tell(); ring() },
  })
  const wrongNumber = (): Both | undefined => {
    const { state, by, digits, country } = readPhone(person.mobile ?? '', office.home)
    if (state !== 'short' && state !== 'long') return
    const { reason, help } = sentence({
      code: `phone.${state}`, field: 'mobile', sure: true, person: '', count: by, ...(digits && { digits }), ...(country && { country }),
    })
    return { ar: `${reason.ar} ${help?.ar ?? ''}`.trim(), en: `${reason.en} ${help?.en ?? ''}`.trim() }
  }
  const problem = (): Both | undefined => (mine.isChecked ? wrongNumber() : undefined)

  // Copying
  /** A long number can make the photo beside it higher than any that lies on the web. Then the nearest one takes its place. */
  const addressOf = (item: ImageItem): string | undefined => {
    const far = (cut: string): number => {
      const [src, ink, , high] = JSON.parse(cut) as [string, string, number, number]
      return src === item.src && ink === (item.ink ?? '') ? Math.abs(high - item.box.h) : Infinity
    }
    const [nearest] = Object.keys(addresses!).filter(cut => far(cut) < Infinity).sort((a, b) => far(a) - far(b))
    return addresses![cutOf(item)] ?? addresses![nearest ?? '']
  }
  const press = (what: 'mail' | 'text') => (): void => {
    const made = finished(addressOf), isDone = !!made && copy(what === 'text' ? { ...made, html: '' } : made)
    mine.copied = isDone ? what : undefined
    tell()
    told.textContent = say(isDone ? 'said' : 'notCopied')
    told.className = isDone ? 'spoken' : 'hint wrong'
  }
  const copyIt = button('', press('mail'), { look: 'main' }), copyPlain = button('', press('text')), told = status()
  copyIt.disabled = copyPlain.disabled = true
  const saveLogo = async (): Promise<void> => {
    await ready
    const logo = layout(signature!, detailsOf(person, office), kit).items.find(({ id, kind }) => kind === 'image' && id === 'logo')
    if (logo?.kind === 'image') save(await pictureForMail(logo, pictures), `${fileName(office.officeEn || office.officeAr || 'logo')}.png`)
  }
  const contact = (): string => contactCard(detailsOf(person, office), language)
  const saveContact = (): void => save(contact(), `${fileName(nameOf(person, language))}.vcf`)

  // Where it goes
  const where = h('h2', {}, chosen(say('where')))
  const last = h('li', {}, where, ...programs(mine, copyPlain))
  /**
   * The button that was pressed says so, and the next step is marked, until something changes. Its words are only put there when they are
   * others: whoever goes from the number straight to the button leaves the field in the middle of the press, and Safari forgets a press on
   * something that was replaced meanwhile.
   */
  let shown: typeof mine.copied | null = null
  const tell = (): void => {
    const wrong = problem()
    mobile.setAttribute('aria-invalid', String(!!wrong))
    hint.textContent = wrong ? said(wrong) : say(usual)
    hint.classList.toggle('wrong', !!wrong)
    if (shown !== mine.copied) {
      shown = mine.copied
      copyIt.replaceChildren(icon(shown === 'mail' ? 'tick' : 'copy'), say(shown === 'mail' ? 'copied' : 'copy'))
      copyPlain.replaceChildren(icon(shown === 'text' ? 'tick' : 'copy'), say(shown === 'text' ? 'copied' : 'plainText'))
    }
    last.className = mine.copied === 'mail' ? 'next' : ''
    if (!mine.copied) told.textContent = ''
  }
  tell()
  void refresh()

  const hasNumber = uses('mobile'), needsLogo = !addresses && !!office.logo && shows('logo')
  return h('ol', { class: 'steps', role: 'list' },
    hasNumber && h('li', {},
      h('h2', {}, h('label', { for: 'mobile' }, say('mobile'))),
      h('div', { class: 'number' }, mobile, hint),
      wrongLine()),
    h('li', {},
      h('h2', {}, say('signature')),
      h('div', { class: 'mailbox' }, place,
        h('div', { class: 'acts' }, copyIt, !!contact() && button(say('saveContact'), saveContact))),
      told,
      !!addresses && !!person.photo && shows('photo') && h('p', { class: 'hint' }, say('photo')),
      needsLogo && h('p', { class: 'hint' }, say('logo')),
      needsLogo && button(say('saveLogo'), () => void saveLogo(), { sign: 'get', look: 'lean' }),
      !hasNumber && wrongLine()),
    last)
}
const digitsOf = (text = ''): string => latinDigits(text).replace(/\D/g, '')

/** The steps in each mail program, behind four tabs. */
function programs(mine: Mine, copyPlain: HTMLElement): Inside[] {
  const panel = h('div', { role: 'tabpanel', id: 'program' })
  const tabs = PROGRAMS.map(({ id, name }) =>
    h('button', { type: 'button', role: 'tab', id: `tab-${id}`, 'aria-controls': 'program', onclick: () => choose(id) }, said(name)))
  const choose = (id: string): void => {
    const at = PROGRAMS.findIndex(program => program.id === id), { steps, note } = PROGRAMS[at]!
    mine.program = id
    tabs.forEach((tab, i) => { tab.setAttribute('aria-selected', String(i === at)); tab.tabIndex = i === at ? 0 : -1 })
    panel.setAttribute('aria-labelledby', `tab-${id}`)
    panel.replaceChildren(
      h('ul', { role: 'list' }, ...steps.map(step => h('li', {}, ...marked(said(step))))),
      ...(note ? [h('p', { class: 'hint' }, said(note))] : []),
      ...(id === 'phone' ? [copyPlain] : []))
  }
  const onkeydown = (event: KeyboardEvent): void => {
    const at = tabs.findIndex(tab => tab === document.activeElement), right = language === 'ar' ? -1 : 1
    const to = { Home: 0, End: tabs.length - 1, ArrowRight: at + right, ArrowLeft: at - right }[event.key]
    if (to === undefined || event.ctrlKey || event.metaKey || event.altKey) return
    event.preventDefault()
    const next = (to + tabs.length) % tabs.length // after the last one comes the first
    choose(PROGRAMS[next]!.id)
    tabs[next]!.focus()
  }
  choose(mine.program)
  return [h('div', { class: 'tabs', role: 'tablist', 'aria-label': say('where'), onkeydown }, ...tabs), panel]
}

// ---- the greeting

/** Draws the greeting again. It belongs to the greeting that stands on the page, and the fields beside it need it. */
let drawAgain = (): void => {}

function fieldsFor({ person }: Mine): HTMLElement {
  const [here, there] = language === 'ar' ? ['Ar', 'En'] as const : ['En', 'Ar'] as const
  const keys = ([`name${here}`, `title${here}`, `name${there}`, `title${there}`] as const).filter(key => uses(key, offered))
  return h('div', { class: 'fields' }, ...keys.map(key => h('label', {}, FIELD_NAMES[key][language],
    h('input', {
      value: person[key] ?? '', maxlength: 80, dir: key.endsWith('Ar') ? 'rtl' : 'ltr', autocomplete: 'off',
      ontext: text => { person[key] = text; drawAgain() },
    }))))
}

function myGreeting(mine: Mine): HTMLElement {
  const { person } = mine, title = said(yourGreeting(day!)), told = status()
  const pageNow = (): Page => {
    const design = offered.find(({ part }) => part === mine.shape)!, shown = nameOf(person) ? person : { ...person, nameAr: '…' }
    return layout(forPerson(design, person), detailsFor(shown, design, office), kit)
  }
  // A real picture and no canvas, so that a finger that stays on it can save or share it, too.
  const picture = h('img', { alt: '' })
  /** The file that stands on the page. The buttons hand over the same one. */
  let file: Promise<File>
  const make = async (): Promise<File> => {
    await ready
    const name = fileName(nameOf(person, language) || title)
    return new File([await pngOf(pageNow(), pictures) as BlobPart], `${name}.png`, { type: 'image/png' })
  }
  const refresh = async (): Promise<void> => {
    const turn = file = make(), src = await dataAddress(await turn), page = pageNow()
    if (turn !== file) return
    const words = page.items.flatMap(item => (item.kind === 'text' ? [withoutMarks(item.lines.map(({ text }) => text).join(' '))] : []))
    Object.assign(picture, { src, alt: `${title}: ${words.join(', ')}`, width: page.w, height: page.h })
  }
  drawAgain = () => { hush(); void refresh() }
  const hush = (): void => { told.textContent = ''; told.className = 'spoken' }

  const saveIt = async (): Promise<void> => {
    const made = await file
    save(made, made.name)
    told.className = 'hint'
    told.textContent = say(isTouched.matches ? 'savedOnPhone' : 'saved')
  }
  const share = async (): Promise<void> => {
    try { await navigator.share({ files: [await file] }) } catch (error) {
      if ((error as Error).name !== 'AbortError') await saveIt() // else the person has closed the list of programs again
    }
  }
  const canShare = !!navigator.canShare?.({ files: [new File([], 'a.png', { type: 'image/png' })] })
  const acts = [
    button(say('save'), () => void saveIt(), { sign: 'get', look: isTouched.matches && !canShare ? 'main' : '' }),
    ...(canShare ? [button(say('share'), () => void share(), { look: isTouched.matches ? 'main' : '' })] : []),
  ]
  mine.shape ??= (offered.find(({ part }) => part === first) ?? offered[0]!).part
  const shapes = offered.map(({ part }) => h('label', {},
    h('input', { type: 'radio', name: 'shape', checked: part === mine.shape, onchange: () => { mine.shape = part; drawAgain() } }),
    chosen(say(part as Shape))))
  void refresh()
  return h('section', { class: 'greeting' },
    h('h2', {}, title),
    h('div', { class: 'picture' }, picture),
    shapes.length > 1 && h('div', { class: 'shapes', role: 'radiogroup', 'aria-label': say('shape') }, ...shapes),
    shapes.length > 1 && h('p', { class: 'hint' }, say(shapes.length > 2 ? 'allShapesNote' : 'shapeNote')),
    h('div', { class: 'acts' }, ...(isTouched.matches ? acts.toReversed() : acts)),
    told)
}

show()
if (matchMedia('(hover: hover)').matches) document.getElementById('search')?.focus()
