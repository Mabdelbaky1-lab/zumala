// Runs in a real browser. Makes the sample office with all its files, and for every page a second, independent version:
// the same lines, set by the browser as normal text of a page. The script that opened the browser compares the two.
import { prepare } from '../lib/examples/flow.ts'
import { VISITOR } from '../lib/examples/look.ts'
import { browserKit, dataAddress, draw, loadFonts, loadPicture, pictureForMail, pngOf, type Pictures } from '../../src/lib/browser.ts'
import { checkPeople } from '../../src/lib/checks.ts'
import { contactCard } from '../../src/lib/contact.ts'
import { dress, forPerson, type Design, type Kind, type Look } from '../../src/lib/design.ts'
import { everyonePage, type EveryoneParts, type Font } from '../../src/lib/everyone.ts'
import { contactsFile, cutOf, foldersZip, greetingsZip, pagePdf, pagesOf, PRINT_DPI, printPdf, signaturesOf, webPicturesZip, type Job } from '../../src/lib/handover.ts'
import { layout } from '../../src/lib/layout.ts'
import { LOOKS } from '../../src/lib/looks.ts'
import { OCCASIONS } from '../../src/lib/occasions.ts'
import { packageZip, sizesOf } from '../../src/lib/package.ts'
import type { Page } from '../../src/lib/page.ts'
import { text } from '../../src/lib/parts.ts'
import { rowsOf } from '../../src/lib/people.ts'
import { detailsOf, FIELDS, type Office, type Person } from '../../src/lib/person.ts'
import { teamCloth } from '../../src/lib/poster.ts'
import { openProject, saveProject } from '../../src/lib/project.ts'
import { SAMPLE_OFFICE, SAMPLE_PEOPLE, samplePictures } from '../../src/lib/sample.ts'
import { FIELD_NAMES } from '../../src/lib/say.ts'
import { designsOf, START, type Offering, type Settings } from '../../src/lib/settings.ts'
import { signatureOf } from '../../src/lib/signature.ts'
import { LTR_OFF, LTR_ON, withoutMarks } from '../../src/lib/text.ts'

/** Until the font files are part of the project, the checks borrow them. Later this is the address of the project's own style sheet. */
const FONTS = 'https://fonts.googleapis.com/css2?family=Alyamama:wght@400..900&family=Readex+Pro:wght@160..700&family=Aref+Ruqaa:wght@700&display=block'
const DAY = '2026-12-24' // so that the next occasion is the same one in every year
const PARTS = (window as unknown as { PARTS: EveryoneParts }).PARTS

const LONG: Person = {
  id: 'long', number: '000123456789', nameAr: 'عبد الرحمن بن عبد العزيز بن محمد المثال مبارك', nameEn: 'Abdulrahman bin Abdulaziz Al-Mithal Mubarak-Harrington',
  titleAr: 'مساعد المدير العام لشؤون التخطيط والتطوير والعلاقات الدولية', titleEn: 'Assistant Director General for Planning, Development and International Relations',
  mobile: '+966 00 555 0199', phone: '+966 00 123 4567 ext 1234', email: 'abdulrahman.bin.abdulaziz@international.example.com', photo: '0101 Waleed Al-Saffar.jpg',
}
const SHORT: Person = { id: 'short', nameAr: 'ليلى' }
/** Every mixture that has ever gone wrong somewhere: numbers, addresses and English words inside an Arabic line. */
const MIXED: Look = {
  id: 'mixed', kind: 'signature', w: 420, h: 168, layers: [
    ['هاتف ', '$mobile', ' تحويلة 214'], ['البريد: ', '$email', ' (', '$web', ')'], ['$titleAr', ' - IT Support - ', '$number'], ['Call هدى on ', '$mobile'], ['٢٠٢٦/١٢/٢٤ و 24/12/2026، 100%'],
    ['المكتب ', '$officePhone', '، الجوال ', '$mobile'], ['Tel ', '$officePhone', ' (', '$mobile', ') هدى'],
  ].map((words, i) => text(`mixed${i}`, '', [0, i * 24, 420, 24], words, 'mail', 12, '#1b1f24')),
}

const office: Office = { ...SAMPLE_OFFICE, pictureFolder: 'https://www.example.com/mail' }, { pictureFolder: _folder, ...noFolder } = office, { logo: _logo, ...noLogo } = office
let people: Person[] = [], pictures: Pictures = new Map(), kit = browserKit(pictures)

/** Reads the list as somebody would paste it from Excel, without the names of the photos: these are matched by themselves. */
async function start(): Promise<unknown> {
  if (![...document.styleSheets].length) await new Promise((done, failed) => document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', crossOrigin: 'anonymous', href: FONTS, onload: done, onerror: failed })))
  await loadFonts(true)
  const headings = Object.fromEntries(FIELDS.map(field => [field, FIELD_NAMES[field].ar])) as Record<typeof FIELDS[number], string>, sample = await samplePictures()
  const list = rowsOf(SAMPLE_PEOPLE.map(({ photo: _photo, ...person }) => person), headings).map(row => row.join('\t')).join('\n'), files = [...sample].map(([name, { file }]) => new File([file], name))
  const { job, problems, count, leftOut, unsure } = await prepare(list, files.filter(({ name }) => name !== 'logo'), files.find(({ name }) => name === 'logo')!, office, START);
  ({ people, pictures, kit } = job)
  return { people: people.length, photos: people.filter(person => person.photo).length, home: job.office.home, problems: problems.map(({ person, code, sure }) => `${person} ${code}${sure ? '' : '?'}`), count, leftOut, unsure, same: JSON.stringify(people) === JSON.stringify(SAMPLE_PEOPLE.map(person => Object.fromEntries(['id', ...FIELDS].filter(key => person[key as 'id']).map(key => [key, person[key as 'id']])))) }
}
const job = (who: Person[], designs: Design[], where = office): Job => ({ people: who, office: where, designs, pictures, kit, language: 'ar' })

// ---- one page after the other

type Case = { name: string; design: Design; person: Person; office: Office }
const PICTURES = Object.fromEntries(LOOKS.signature.map(({ id }) => [`signature.${id}`, { photo: { hidden: false }, logo: { hidden: false } }])), GREETING_PHOTO = Object.fromEntries(LOOKS.greeting.map(({ id }) => [`greeting.${id}`, { photo: { hidden: false } }]))

/** All looks of one kind in the three versions, with these settings. */
function every(kind: Offering, more: object = {}, changes: Settings['changes'] = {}): Design[] {
  return (['both', 'ar', 'en'] as const).flatMap(version => LOOKS[kind].flatMap(({ id }) =>
    designsOf({ ...START, changes, [kind]: { ...START[kind], look: id, version, ...more } }, office, people, DAY).filter(design => design.kind === kind)))
}
let known: Case[] | undefined
/** Signatures and cards with everybody who is difficult. On greetings and certificates these people take turns. */
function cases(): Case[] {
  if (known) return known
  const [ordinary, , , , , noPhoto, , noArabic] = people.slice(1), longest = people[28]!, someone = [ordinary!, noPhoto!, noArabic!, longest, LONG, SHORT, { ...longest, id: 'smaller', smaller: true }]
  const facts = { ar: { course: 'السلامة عند العمل على ارتفاع', place: 'الرياض', reason: 'مشروع مظلات المدارس', hours: '6 ساعات' }, en: { course: 'Working safely at height', place: 'Riyadh', reason: 'the school shades project', hours: '6 hours' } }
  const out: Case[] = [], add = (design: Design, person: Person, where = office) =>
    out.push({ name: [design.kind, design.id, design.part, design.day, design.version, design.hand && 'hand', where === noLogo && 'no logo'].filter(Boolean).join(' ') + ` / ${person.id}`, design, person, office: where })
  for (const [i, designs] of [every('signature'), every('signature', {}, PICTURES), every('card')].entries()) for (const [d, design] of designs.entries())
    for (const [p, person] of (design.part === 'back' ? [ordinary!] : i === 1 ? [ordinary!, noPhoto!, longest, LONG] : someone).entries()) add(design, person, (d + p) % 3 === 2 ? noLogo : office)
  let turn = 0
  for (const [i, day] of OCCASIONS.entries()) for (const design of every('greeting', { day, hand: i % 2 === 1, dayColours: i % 2 === 0 }, i > 2 ? GREETING_PHOTO : {})) add(design, someone[turn++ % someone.length]!, turn % 4 ? office : noLogo)
  for (const kind of ['thanks', 'attended', 'finished'] as const) for (const design of every('certificate', { kind, facts, signer: people[0]!.id, date: '2026-12-23', people: someone.map(({ id }) => id), hand: kind === 'attended' })) add(design, someone[turn++ % someone.length]!)
  // What the looks do not have, a look that somebody changed by hand, and the poster of the team.
  for (const person of [ordinary!, noPhoto!, LONG]) add(dress(VISITOR, { colour: START.colour }), person)
  for (const person of someone) add(dress(MIXED, { colour: START.colour }), person)
  const byHand = { nameAr: { scale: 1.3 }, nameEn: { scale: 0.85, color: '#ffd84a' as const }, titleAr: { dx: -1, dy: 1.5 }, photo: { corners: 1 }, number: { scale: 1.2 } }
  for (const kind of ['signature', 'card', 'greeting'] as const) for (const design of every(kind, {}, Object.fromEntries(LOOKS[kind].map(({ id }) => [`${kind}.${id}${kind === 'card' ? '.front' : ''}`, byHand])))) if (design.version === 'both' && design.part !== 'back') { add(design, ordinary!); out.at(-1)!.name += ' changed' }
  for (const version of ['both', 'ar', 'en'] as const) add(dress(teamCloth(people), { colour: START.colour, version }), { id: 'team' })
  return (known = out)
}

/** Names of two and three parts, as most lists have them. */
const EVERYDAY = [['محمد الصفار', 'Mohammed Al-Saffar'], ['عبدالرحمن الشرباتي', 'Abdulrahman Al-Sharabati'], ['نورة خالد الحداد', 'Noura Khalid Al-Haddad'], ['عبدالله محمد الوراق', 'Abdullah Mohammed Al-Warraq'], ['محمد رفيق النجار', 'Mohammed Rafiq Al-Najjar']]
/** What the finished pages add to the remarks about the list, with the real fonts: in every look, in every language and for every day. */
function story(): Record<string, string[]> {
  const designs = [...every('signature'), ...every('card'), ...[true, false].flatMap(hand => [...every('certificate', { hand }), ...OCCASIONS.flatMap(day => every('greeting', { day, hand }))])]
  const usual = EVERYDAY.map(([nameAr, nameEn], i): Person => ({ ...people[1]!, id: `usual${i}`, nameAr: nameAr!, nameEn: nameEn! }))
  return Object.fromEntries(designs.map(design => [[design.kind, design.id, design.part, design.day, design.version, design.hand && 'by hand'].filter(Boolean).join(' '),
    checkPeople([...people, ...usual], { shown: [], pages: person => [layout(forPerson(design, person), detailsOf(person, office), kit)] }).map(({ person = 'all', code }) => `${person} ${code}`)]))
}
const pageOf = ({ design, person, office }: Case): Page => layout(forPerson(design, person), detailsOf(person, office), kit)
const withoutText = (page: Page): Page => ({ ...page, items: page.items.filter(item => item.kind !== 'text') })
const scrambled = (page: Page): Page => ({ ...page, items: page.items.map(item => (item.kind === 'text' ? { ...item, lines: item.lines.map(line => ({ ...line, text: withoutMarks(line.text) })) } : item)) })
const dpiOf = (kind: Kind): number | undefined => PRINT_DPI[kind as keyof typeof PRINT_DPI]

/** Everything the comparison needs to know about one page. */
function describe(index: number) {
  const { name, design } = cases()[index]!, page = pageOf(cases()[index]!)
  return {
    name, kind: design.kind, unit: page.unit, dpi: dpiOf(design.kind), w: page.w, h: page.h, bleed: page.bleed,
    lines: page.items.flatMap(item => (item.kind === 'text' ? item.lines.map(line => {
      const { left, right } = kit.ink(line.text, item.font, item.weight), out = (from: number, to: number) => from < item.box.x - 0.02 * item.size || to > item.box.x + item.box.w + 0.02 * item.size
      return { ...line, id: item.id, fit: item.fit, size: item.size, ...kit.rise(item.font, item.weight), outside: out(line.x, line.x + line.w) && out(line.x - left * item.size, line.x + line.w + right * item.size) } // neither its width nor its ink stays in the box
    }) : [])),
  }
}

/** The witness: every line as normal text of a page, black on white, with <span dir> where the canvas uses marks. It stands on the baseline that the layout names. */
function showWitness(index: number, scale: number): void {
  const page = pageOf(cases()[index]!), body = document.body
  body.replaceChildren()
  Object.assign(body.style, { background: '#fff', position: 'relative' })
  for (const item of page.items) {
    if (item.kind !== 'text') continue
    for (const line of item.lines) {
      const element = document.createElement('div'), foot = Object.assign(document.createElement('span'), { style: 'display:inline-block;width:0;height:0' })
      element.dir = line.dir
      Object.assign(element.style, {
        position: 'absolute', whiteSpace: 'pre', lineHeight: 'normal', left: `${(line.x + page.bleed) * scale}px`, top: '0px',
        font: `${item.weight} ${item.size * scale}px ${item.font}`, letterSpacing: item.spacing ? `${item.spacing}em` : 'normal',
      })
      line.text.split(LTR_ON).forEach((part, i) => {
        const [inside = '', after = ''] = i ? part.split(LTR_OFF) : ['', part]
        if (inside) element.append(Object.assign(document.createElement('span'), { dir: 'ltr', textContent: inside }))
        element.append(after)
      })
      element.append(foot) // a box without a size stands on the baseline, so it tells where that is
      body.append(element)
      element.style.top = `${(line.base + page.bleed) * scale - foot.getBoundingClientRect().bottom}px`
      foot.remove()
    }
  }
}

/** The real signature in a page, once as it is and once with invisible text, so that only the text is left. */
async function showSignature(index: number, invisible: boolean): Promise<number> {
  const page = pageOf(cases()[index]!), addresses = new Map<string, string>()
  for (const item of page.items) if (item.kind === 'image') addresses.set(cutOf(item), await dataAddress(await pictureForMail(item, pictures)))
  const signature = signatureOf(page, item => addresses.get(cutOf(item)))
  if ('clash' in signature) throw new Error(`These two overlap: ${signature.clash}`)
  document.body.innerHTML = `${invisible ? '<style>td, td * { color: transparent !important }</style>' : ''}${signature.html}`
  await Promise.all([...document.images].map(image => image.decode()))
  return signature.html.length
}

const base64 = async (data: Blob | Uint8Array): Promise<string> => (await dataAddress(new Blob([data as BlobPart]))).split(',')[1] ?? ''
async function picture(index: number, how: { scale?: number; dpi?: number }, only: 'all' | 'no text' | 'scrambled' = 'all'): Promise<string> {
  const page = pageOf(cases()[index]!)
  return base64(await pngOf(only === 'all' ? page : only === 'no text' ? withoutText(page) : scrambled(page), pictures, how))
}
const pdf = async (index: number): Promise<string> => {
  const { design, person, office } = cases()[index]!, { kind } = design
  return base64(kind === 'card' || kind === 'certificate' ? await printPdf(job([person], [design], office), kind, true) : await pagePdf(pageOf(cases()[index]!), pictures, 'Poster', true))
}

// ---- the page for everyone

const withPictures = (more: Partial<Settings> = {}): Design[] => designsOf({ ...START, changes: PICTURES, ...more }, office, people, DAY)
const bothShapes = (more: Partial<Settings> = {}): Design[] => (['square', 'upright'] as const).flatMap((shape, i) => withPictures({ greeting: { ...START.greeting, shape }, ...more }).filter(({ kind, part }) => (kind === 'greeting' ? part === shape : !i)))

/** The borrowed fonts as files, for the page that carries its own. They stay in the memory of this page. */
async function fontFiles(): Promise<Font[]> {
  const faces = [...document.styleSheets].flatMap(sheet => [...sheet.cssRules]).filter(rule => rule instanceof CSSFontFaceRule).map(rule => rule.style)
  const needed = faces.filter(style => !/Ruqaa/.test(style.getPropertyValue('font-family')) && /U\+0*(600-0*6FF|0-0*FF)\b/i.test(style.getPropertyValue('unicode-range')))
  return Promise.all(needed.map(async style => ({ family: style.getPropertyValue('font-family').replace(/['"]/g, ''), weight: style.getPropertyValue('font-weight'), data: await (await fetch(/url\("?([^")]+)/.exec(style.getPropertyValue('src'))![1]!)).blob() })))
}

/** The file, and what the office itself would hand to the second person of the list. web: there is a public folder for pictures. */
async function everyone(web: boolean, stranger: Partial<Person>, more: { mobiles?: boolean; until?: string; fonts?: boolean } = {}) {
  const list = [...people, { ...stranger, id: 'stranger' }], all = job(list, bothShapes(), web ? office : noFolder)
  const blob = await everyonePage(all, PARTS, { colour: START.colour, ask: 'reem@example.com', ...more, fonts: more.fonts ? await fontFiles() : [] }), [greeting] = pagesOf(people[1]!, all).filter(({ design }) => design.part === 'square')
  const { mobile: _mobile, ...without } = people[1]!, signatures = await signaturesOf(all, web ? 'web' : 'none')
  return {
    file: await base64(blob), signature: signatures.of(people[1]!), withoutMobile: signatures.of(more.mobiles ? people[1]! : without), greeting: await base64(await pngOf(greeting!.page, pictures)),
    contact: contactCard(detailsOf(people[1]!, office), 'en'),
  }
}

// ---- the folders for everyone, and the one ZIP with everything

/** Two ordinary people, one without an Arabic name, the one with long details, and one whose details try to be code. */
async function folders(web: boolean, stranger: Partial<Person>): Promise<string[]> {
  const list = [people[1]!, { ...people[1]!, id: 'again', number: '0999' }, people[8]!, LONG, { ...stranger, id: 'stranger' }]
  const all = job(list, bothShapes({ certificate: { ...START.certificate, people: list.map(({ id }) => id) } }), web ? office : noFolder)
  return Promise.all([await foldersZip(all), await greetingsZip(all), await webPicturesZip(all), new Blob([contactsFile(all)])].map(base64))
}

async function everything(count: number, some: number[] = []) {
  const steps: object[] = [], list = people.slice(0, count), all = { ...job(list, designsOf({ ...START, certificate: { ...START.certificate, people: list.slice(0, 2).map(({ id }) => id) } }, office, list, DAY)), progress: (step: object) => { steps.push(step) } }
  const only = some.length ? { only: some.map(i => list[i]!.id) } : {}
  const contents = { page: { parts: PARTS, colour: START.colour }, cards: { ...only }, greetings: { shape: START.greeting.shape, ...only }, certificates: true, project: () => saveProject({ people: list, office, settings: START }, pictures) }
  const sizes = await sizesOf(all, contents), stop = new AbortController()
  const stopped = await packageZip({ ...all, signal: stop.signal, progress: () => stop.abort() }, contents).then(() => 'finished', error => (error as Error).name)
  return { zip: await base64(await packageZip(all, contents)), sizes, steps, stopped }
}

// ---- many people

async function measure(count: number, file: 'none' | 'picture' | 'folders' | 'cards' | 'greetings' | 'everyone' | 'web' | 'project' | 'package') {
  // Everyone gets a photo of their own, even if two look alike. So nothing is saved by drawing one photo twice.
  const many = Array.from({ length: count }, (_, i): Person => ({ ...people[i % people.length]!, id: `m${i}`, number: String(1001 + i), photo: `m${i}` }))
  for (const [i, { photo }] of many.entries()) if (!pictures.has(photo!)) pictures.set(photo!, await loadPicture(pictures.get(people[i % people.length]!.photo ?? people[0]!.photo!)!.file))
  const settings: Settings = { ...START, changes: { ...PICTURES, ...GREETING_PHOTO }, certificate: { ...START.certificate, people: many.map(({ id }) => id) } }, all = job(many, bothShapes(settings)), begin = performance.now()
  const blob = file === 'folders' ? await foldersZip(all) : file === 'cards' ? await printPdf(all) : file === 'greetings' ? await greetingsZip(all) : file === 'web' ? await webPicturesZip(all)
    : file === 'project' ? await saveProject({ people: many, office, settings }, pictures) : file === 'everyone' ? await everyonePage(all, PARTS, { colour: START.colour, mobiles: true })
    : file === 'package' ? await packageZip({ ...all, designs: designsOf(START, office, many, DAY) }, { page: { parts: PARTS, colour: START.colour }, cards: {}, greetings: { shape: START.greeting.shape }, project: () => saveProject({ people: many, office, settings }, pictures) })
    : file === 'picture' ? new Blob([await pngOf(pagesOf(many[1]!, all).find(({ design }) => design.part === 'square')!.page, pictures) as BlobPart])
    : (checkPeople(many, { shown: [...FIELDS], pages: person => pagesOf(person, all).map(({ page }) => page) }), new Blob([]))
  const ms = performance.now() - begin
  if (file === 'project') await openProject(new Uint8Array(await blob.arrayBuffer()))
  Object.assign(window, { last: blob })
  return { file, count, ms, kilobytes: Math.round(blob.size / 1024) }
}
const last = (): Promise<string> => base64((window as unknown as { last: Blob }).last)

/** For looking at it: one page on the screen, as large as wanted. */
function show(index: number, scale: number, bleed?: number): void {
  document.body.style.background = '#8a94a0'
  document.body.replaceChildren(draw(pageOf(cases()[index]!), pictures, { scale, ...(bleed !== undefined && { bleed }) }))
}

Object.assign(window, { proof: { start, cases: () => cases().map(({ name }) => name), story, describe, showWitness, showSignature, picture, pdf, everyone, folders, everything, measure, last, show } })
