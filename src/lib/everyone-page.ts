// Runs inside the file that everyone gets. The build puts it and the parts of the library that it uses into one script.
// It lays out and draws with the same code as the tool, so a colleague sees what the office saw. It stores nothing.
import {
  browserKit, copy, dataAddress, draw, loadFonts, loadMade, pictureForMail, pngOf, save, type Loaded, type Pictures,
} from './browser.ts'
import { contactCard } from './contact.ts'
import { forPerson, type Phrase } from './design.ts'
import type { Handout } from './everyone.ts'
import { fileName } from './files.ts'
import { cutOf } from './handover.ts'
import { linkFor } from './html.ts'
import { layout } from './layout.ts'
import { today } from './occasions.ts'
import type { ImageItem, Page } from './page.ts'
import { detailsOf, nameOf, type Detail, type Person } from './person.ts'
import { readPhone } from './phone.ts'
import { colleagues, EVERYONE as SAY, FIELD_NAMES, namesFound, noName, PROGRAMS, promised, sentence, writeTo, yourGreeting } from './say.ts'
import { signatureOf, type Signature } from './signature.ts'
import { byName, find } from './staff.ts'
import type { Both, Lang } from './text.ts'

const {
  office, people, signature, greetings, until, mobiles, ask, pictures: inside, addresses, shape: first, language: usual,
} = JSON.parse(document.getElementById('data')!.textContent!) as Handout
let language: Lang = /^(ar|en)\b/.exec(navigator.language)?.[1] as Lang | undefined ?? usual
const pictures: Pictures = new Map()
const kit = browserKit(pictures)
const bare = { ...kit, picture: () => undefined }
const offered = until && today() > until ? [] : greetings
const day = offered[0]?.day
const uses = (field: Detail | Phrase, designs = signature ? [signature] : []) =>
  designs.some(({ layers }) =>
    layers.some(layer =>
      !layer.hidden && layer.kind === 'text' && layer.words.some(word => typeof word !== 'string' && word.field === field)))
const ready = Promise.all([
  loadFonts(greetings.some(({ hand }) => hand)),
  ...Object.entries(inside).map(async ([name, { data, inks = {}, ...picture }]) => {
  // In place of a photo that is only on the web
  const loaded = data
    ? await loadMade(blobFrom(data))
    : {
      image: draw(
        {
          kind: 'greeting',
          unit: 'px',
          w: 40,
          h: 50,
          bleed: 0,
          items: [{ kind: 'shape', id: '', box: { x: 0, y: 0, w: 40, h: 50 }, fill: '#d9dde2', radius: 0 }],
        },
        pictures,
        { scale: picture.w / 40 }),
      file: new Blob(),
    }
  const inked = await Promise.all(Object.entries(inks).map(async ([ink, one]) => [ink, await loadMade(blobFrom(one.data))] as const))
  pictures.set(name, { ...loaded, ...picture, inks: new Map<string, Loaded>(inked) })
}),
])

/** Makes one element. Text goes in as text, never as HTML. */
function make<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  set: Partial<Record<string, unknown>> = {},
  ...inside: (Node | string)[]
): HTMLElementTagNameMap[Tag] {
  const element = document.createElement(tag)
  for (const [key, value] of Object.entries(set)) {
    key in element ? Object.assign(element, { [key]: value }) : element.setAttribute(key, String(value))
  }
  element.append(...inside)
  return element
}
const say = (key: keyof typeof SAY): string => SAY[key][language]
const said = (text?: Both): string => text?.[language] ?? ''
/** The names of menus stand in <b>. */
const marked = (text: string): Node[] => text.split(/<b>(.*?)<\/b>/).map((words, i) => (i % 2 ? make('b', {}, words) : new Text(words)))
const button = (text: string, onclick: () => void, className = ''): HTMLButtonElement =>
  make('button', { type: 'button', onclick, className }, text)
/** A mail to the person who answers questions, with a ready subject and nothing else. */
const askLink = (): Node[] => {
  const link = linkFor(ask?.email ?? '')
  return ask && link?.startsWith('mailto:')
    ? [make('a', { href: `${link}?subject=${encodeURIComponent(say('subject'))}` }, said(writeTo(ask)))]
    : []
}

/** The whole page is made anew for every step. The heading gets the focus, so a screen reader says where one is. */
function show(content: () => Node[], focus = true): void {
  document.documentElement.lang = language
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr'
  const logo = inside[office.logo ?? ''], other = language === 'ar' ? 'en' : 'ar'
  document.body.replaceChildren(
    make(
      'header',
      { className: logo?.pale ? 'deep' : '' },
      ...(logo?.data ? [make('img', { src: logo.data, alt: '' })] : []),
      make('strong', {}, office[language === 'ar' ? 'officeAr' : 'officeEn'] || office.officeAr || office.officeEn || ''),
      make(
        'button',
        { type: 'button', lang: other, onclick: () => { language = other; show(content) } },
        other === 'en' ? 'English' : 'العربية')),
    make('main', {}, ...content()), make('footer', {}, say('foot')))
  if (focus) document.querySelector('h1')!.focus()
}

// ---- find your name

function names(): Node[] {
  const sorted = byName(people, language).map(person => ({ person, name: nameOf(person, language) }))
  const list = make('ul', { className: 'people' })
  const count = make('p', { className: 'count', role: 'status' }), nobody = make('p', { className: 'hint', hidden: true })
  const rows = new Map(sorted.map(({ person, name }) => {
    const other = nameOf(person, language === 'ar' ? 'en' : 'ar')
    return [
      person,
      make(
        'li',
        {},
        make(
          'button',
          { type: 'button', onclick: () => show(own(person)) },
          make('b', {}, make('bdi', {}, name)),
          ...(other === name ? [] : [make('small', {}, make('bdi', {}, other))]))),
    ]
  }))
  list.append(...rows.values())
  const search = make('input', {
    id: 'search',
    type: 'search',
    autocomplete: 'off',
    oninput: () => {
      const typed = search.value.trim(), found = new Set(find(people, typed))
      for (const [person, row] of rows) row.hidden = !found.has(person)
      count.textContent = said(typed ? namesFound(found.size) : colleagues(people.length))
      nobody.hidden = found.size > 0
      nobody.replaceChildren(make('b', {}, said(noName(typed))), ' ', say('tryAgain'))
    },
    onkeydown: ({ key }: KeyboardEvent) => {
      const left = [...rows].filter(([, row]) => !row.hidden)
      if (key === 'Enter' && left.length === 1) show(own(left[0]![0]))
    },
  })
  count.textContent = said(colleagues(people.length))
  return [
    make('h1', { tabIndex: -1 }, say('find')), ...(signature || day ? [make('p', {}, said(promised(!!signature, day)))] : []),
    ...(people.length > 12 ? [make('label', { htmlFor: 'search' }, say('search')), search] : []), count, nobody, list,
    make('p', {}, say('missing'), ' ', ...askLink(), ...(offered.length ? [' ', button(say('write'), () => show(own()), 'plain')] : [])),
    make('p', { className: 'hint' }, say(mobiles ? 'safeIn' : 'safe')),
  ]
}

// ---- your own page. Somebody who is not in the list writes the name on the greeting.

const own = (person?: Person) => (): Node[] => {
  const now: Person = { ...(person ?? { id: '' }) }
  const title = person && (now[language === 'ar' ? 'titleAr' : 'titleEn'] || now.titleAr || now.titleEn)
  const parts = [
    ...(person && signature ? mySignature(now) : []),
    offered.length ? myGreeting(now, !person) : make('p', { className: 'hint' }, say('noGreeting')),
  ]
  return [
    button(say('back'), () => show(names), 'plain'),
    make('h1', { tabIndex: -1, dir: 'auto' }, person ? nameOf(now, language) : say('write')),
    ...(title ? [make('p', { dir: 'auto' }, title)] : []),
    make('div', { className: 'two' }, ...parts), ...(person ? [make('p', {}, say('wrong'), ' ', ...askLink())] : []),
  ]
}

function mySignature(now: Person): Node[] {
  const frame = make('iframe', { sandbox: 'allow-same-origin', title: say('signature') })
  const told = make('p', { className: 'told', role: 'status' })
  const problem = make('p', { className: 'problem', role: 'alert', id: 'problem' })
  const page = (whole = !!addresses): Page => layout(signature!, detailsOf(now, office), whole ? kit : bare)
  /** A long number can make the photo beside it higher than any that lies on the web. Then the nearest one takes its place. */
  const addressOf = (item: ImageItem): string | undefined => {
    const far = (cut: string) => {
      const [src, ink, , h] = JSON.parse(cut) as [string, string, number, number]
      return src === item.src && ink === (item.ink ?? '') ? Math.abs(h - item.box.h) : Infinity
    }
    const [nearest] = Object.keys(addresses!).filter(cut => far(cut) < Infinity).sort((a, b) => far(a) - far(b))
    return addresses![cutOf(item)] ?? addresses![nearest ?? '']
  }
  const finished = (address: (item: ImageItem) => string | undefined): Signature | undefined => {
    const made = signatureOf(page(), address)
    return 'html' in made ? made : undefined
  }
  let count = 0
  const refresh = async () => {
    const mine = ++count
    calm()
    await ready
    const seen = new Map(await Promise.all(page().items
      .flatMap(item => (item.kind === 'image' ? [item] : []))
      .map(async item => [cutOf(item), await dataAddress(await pictureForMail(item, pictures))] as const)))
    // A frame of its own, so that nothing of this page changes how it looks
    if (mine === count) frame.srcdoc = `<body style="margin:0">${finished(item => seen.get(cutOf(item)))?.html ?? ''}</body>`
  }
  frame.onload = () => {
    const table = frame.contentDocument!.querySelector('table')
    if (!table) return
    const width = Number(table.getAttribute('width')), scale = Math.min(1, frame.parentElement!.clientWidth / width)
    Object.assign(frame.style, {
      width: width + 'px',
      height: table.offsetHeight + 'px',
      transform: `scale(${scale})`,
      marginBottom: `${table.offsetHeight * (scale - 1)}px`,
    })
  }
  const mobile = make('input', {
    id: 'mobile',
    type: 'tel',
    dir: 'ltr',
    autocomplete: 'tel',
    maxLength: 40,
    value: now.mobile ?? '',
    'aria-describedby': 'problem',
    oninput: () => { now.mobile = mobile.value; check(false); void refresh() },
    onchange: () => check(true),
  })
  /** While somebody is still typing, only a mistake that was put right is noticed. */
  const check = (finished: boolean) => {
    const { state, by, digits, country } = readPhone(mobile.value, office.home), wrong = state === 'short' || state === 'long'
    if (wrong && !finished && problem.textContent === '') return
    const words = wrong
      ? sentence({
        code: `phone.${state}`,
        field: 'mobile',
        sure: true,
        person: '',
        count: by,
        ...(digits && { digits }),
        ...(country && { country }),
      })
      : undefined
    problem.textContent = words ? `${said(words.reason)} ${said(words.help)}`.trim() : ''
    mobile.setAttribute('aria-invalid', String(!!words))
  }
  /** The button that was pressed says so, until something changes. */
  const calm = () => { told.textContent = ''; copyIt.textContent = say('copy'); copyPlain.textContent = say('plainText') }
  const press = (pressed: HTMLButtonElement, plain: boolean) => {
    const made = finished(addressOf), done = !!made && copy(plain ? { ...made, html: '' } : made)
    calm()
    if (done) pressed.textContent = say('copied')
    told.textContent = say(done ? 'said' : 'notCopied')
  }
  const copyIt = button('', () => press(copyIt, false)), copyPlain = button('', () => press(copyPlain, true), 'plain')
  void refresh()
  const shows = (from: 'logo' | 'photo'): boolean =>
    signature!.layers.some(layer => layer.kind === 'picture' && layer.from === from && !layer.hidden)
  const saveLogo = async () => {
    await ready
    const logo = layout(signature!, detailsOf(now, office), kit).items.find(item => item.kind === 'image')
    if (logo) save(await pictureForMail(logo, pictures), `${fileName(office.officeEn || office.officeAr || 'logo')}.png`)
  }
  const contact = contactCard(detailsOf(now, office), language)
  return [make('section', {},
    ...(uses('mobile')
      ? [
        make('label', { htmlFor: 'mobile' }, say('mobile')),
        mobile,
        problem,
        make('p', { className: 'hint' }, say(mobiles && now.mobile ? 'mobileHintIn' : 'mobileHint')),
      ]
      : []),
    make(
      'h2',
      {},
      say('signature')), make(
        'div',
        { className: 'preview' },
        frame), ...(addresses && now.photo && shows('photo') ? [make('p', { className: 'hint' }, say('photo'))] : []), copyIt, told,
    ...(!addresses && office.logo && shows('logo')
      ? [make('p', { className: 'hint' }, say('logo')), button(say('saveLogo'), saveLogo, 'plain')]
      : []),
    make('h2', {}, say('where')),
    ...PROGRAMS.map(({ id, name, steps, note }, i) =>
      make(
        'details',
        { name: 'program', open: i === 0 },
        make('summary', {}, said(name)),
        make('ol', {}, ...steps.map(step => make('li', {}, ...marked(said(step))))),
        ...(note ? [make('p', {}, said(note))] : []),
        ...(id === 'phone' ? [copyPlain] : []))),
    ...(contact
      ? [button(
        say('saveContact'),
        () => save(contactCard(detailsOf(now, office), language), fileName(nameOf(now, language)) + '.vcf'),
        'plain')]
      : []))]
}

function myGreeting(now: Person, write: boolean): Node {
  const place = make('div', { className: 'picture' }), told = make('p', { className: 'told', role: 'status' })
  let shape = (offered.find(({ part }) => part === first) ?? offered[0]!).part, count = 0
  const page = (): Page => {
    const design = forPerson(offered.find(({ part }) => part === shape)!, now), shown = { ...now, ...now.short }
    return layout(design, detailsOf(nameOf(shown) ? shown : { ...shown, nameAr: '…' }, office), kit)
  }
  const refresh = async () => {
    const mine = ++count
    await ready
    told.textContent = ''
    if (mine === count) place.replaceChildren(draw(page(), pictures))
  }
  const field = (key: 'nameAr' | 'nameEn' | 'titleAr' | 'titleEn') => make('label', {}, FIELD_NAMES[key][language],
    make('input', {
      value: now[key] ?? '',
      maxLength: 80,
      dir: key.endsWith('Ar') ? 'rtl' : 'ltr',
      oninput: ({ target }: Event) => { now[key] = (target as HTMLInputElement).value; void refresh() },
    }))
  const file = async () => new File(
    [await pngOf(page(), pictures) as BlobPart],
    `${fileName(nameOf(now, language) || said(yourGreeting(day!)))}.png`,
    { type: 'image/png' })
  const share = button(
    say('share'),
    async () => { try { await navigator.share({ files: [await file()] }) } catch { /* the person closed the sheet */ } },
    'plain')
  share.hidden = !navigator.canShare?.({ files: [new File([], 'a.png', { type: 'image/png' })] })
  void refresh()
  return make(
    'section',
    {},
    make('h2', {}, said(yourGreeting(day!))),
    ...(write
      ? [make(
        'div',
        { className: 'fields' },
        ...(['nameAr', 'nameEn', 'titleAr', 'titleEn'] as const).filter(key => uses(key, offered)).map(field))]
      : []),
    place,
    ...(offered.length > 1 ? [make('div', { className: 'shapes', role: 'group', 'aria-label': say('shape') }, ...offered.map(({ part }) => {
      const choice = button(
        say(part as 'square' | 'upright'),
        () => {
          shape = part
          choice.parentElement!.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === choice)))
          void refresh()
        },
        'plain')
      choice.setAttribute('aria-pressed', String(part === shape))
      return choice
    }))] : []),
    make(
      'div',
      { className: 'row' },
      button(say('save'), async () => {
        const picture = await file()
        save(picture, picture.name)
        told.textContent = say(matchMedia('(pointer: coarse)').matches ? 'savedOnPhone' : 'saved')
      }),
      share),
    told)
}

function blobFrom(address: string): Blob {
  const [head = '', body = ''] = address.split(','), letters = atob(body)
  return new Blob([Uint8Array.from(letters, letter => letter.charCodeAt(0))], { type: head.slice(5, head.indexOf(';')) })
}

show(names, false)
if (matchMedia('(hover: hover)').matches) document.getElementById('search')?.focus() // on a phone the keyboard would cover the names
