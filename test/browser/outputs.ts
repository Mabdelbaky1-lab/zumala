// The files that the office gives away, made in a real browser: the page for everyone, the folders, the one ZIP with
// everything. And how long they take.
import { draw, loadPicture, pngOf } from '../../src/lib/browser.ts'
import { checkPeople } from '../../src/lib/checks.ts'
import { contactCard } from '../../src/lib/contact.ts'
import type { Design, Letters, Shape } from '../../src/lib/design.ts'
import { everyonePage, type EveryoneOptions, type EveryoneParts, type Font } from '../../src/lib/everyone.ts'
import {
  cardsZip, contactsFile, foldersZip, greetingsZip, pagesOf, printPdf, signaturesOf, webPicturesZip, type Job,
} from '../../src/lib/handover.ts'
import { packageZip, sizesOf, type Contents, type Entry } from '../../src/lib/package.ts'
import type { Page } from '../../src/lib/page.ts'
import { detailsOf, FIELDS, type Office, type Person } from '../../src/lib/person.ts'
import { openProject, saveProject } from '../../src/lib/project.ts'
import { designsOf, START, type Settings } from '../../src/lib/settings.ts'
import type { Lang } from '../../src/lib/text.ts'
import { LONG } from './cases.ts'
import { DAY, here, jobFor, OFFICE, onEvery, person } from './office.ts'
import { base64 } from './witness.ts'

const PARTS = (window as unknown as { PARTS: EveryoneParts }).PARTS
const officeFor = (web: boolean): Office => { const { pictureFolder: _folder, ...without } = OFFICE; return web ? OFFICE : without }

/** Everything that can be made for these people. inMail: the pictures in the signature. At the start it has none. */
function designs(people: Person[], more: Partial<Settings> = {}, inMail: ('photo' | 'logo')[] = ['photo', 'logo']): Design[] {
  const changes = onEvery('signature', Object.fromEntries(inMail.map(id => [id, { hidden: false }])))
  return designsOf({ ...START, changes, ...more }, OFFICE, people, DAY)
}

/** The fonts as files, for the page that carries its own. */
async function fontFiles(): Promise<Font[]> {
  const faces = [...document.styleSheets]
    .flatMap(sheet => [...sheet.cssRules])
    .filter(rule => rule instanceof CSSFontFaceRule)
    .map(({ style }) => (name: string) => style.getPropertyValue(name).trim())
  // Tahoma stands in the test page only, for machines that do not have it.
  return Promise.all(faces.filter(of => of('font-family') !== 'Tahoma').map(async of => ({
    family: of('font-family').replace(/['"]/g, ''),
    weight: of('font-weight'),
    range: of('unicode-range'),
    data: await (await fetch(/url\("?([^")]+)/.exec(of('src'))![1]!)).blob(),
  })))
}

/** What a test can ask for beside the options of the page. */
type Wanted = Partial<EveryoneOptions> & {
  web?: boolean                              // there is a public folder for pictures
  count?: number                             // only the first people of the list
  stranger?: Partial<Person>                 // one person more, at the end of the list
  changes?: Record<string, Partial<Person>>  // other details for some people, by their id
  inMail?: ('photo' | 'logo')[]              // the pictures in the signature
  letters?: Letters                          // of the greeting
}

/** The page for everyone, the list that it was made from, and what the office itself would hand to the second person of this list. */
export async function everyone({ web = false, count, stranger, changes = {}, inMail, letters, shape = 'square', ...options }: Wanted = {}) {
  const list = here.people.slice(0, count).map(person => ({ ...person, ...changes[person.id] }))
  if (stranger) list.push({ ...stranger, id: 'stranger' })
  const huda = list[1]!, all = jobFor(list, designs(list, { greeting: { ...START.greeting, letters, shape } }, inMail), officeFor(web))
  const blob = await everyonePage(all, PARTS, { colour: START.colour, ask: 'reem@example.com', fonts: await fontFiles(), shape, ...options })
  const greeting = pagesOf(huda, all).find(({ design }) => design.part === shape)!
  const { mobile: _mobile, ...without } = huda, signatures = await signaturesOf(all, web ? 'web' : 'none')
  return {
    file: await base64(blob),
    people: list,
    signature: signatures.of(huda),
    withoutMobile: signatures.of(options.mobiles ? huda : without),
    greeting: await base64(await pngOf(greeting.page, here.pictures)),
    contact: contactCard(detailsOf(huda, OFFICE), 'ar'),
  }
}

/**
 * Two ordinary people, one without an Arabic name, the one with long details, and one whose details try to be code. Their office has
 * chosen the size for a chat, so there are all three.
 */
export async function folders(web: boolean, stranger: Partial<Person>): Promise<string[]> {
  const list = [person('p2'), { ...person('p2'), id: 'again', number: '0999' }, person('p9'), LONG, { ...stranger, id: 'stranger' }]
  const all = jobFor(list, designs(list, {
    greeting: { ...START.greeting, shape: 'chat' }, certificate: { ...START.certificate, people: list.map(({ id }) => id) },
  }), officeFor(web))
  return Promise.all([
    await foldersZip(all),
    await cardsZip(all),
    await greetingsZip(all),
    await webPicturesZip(all),
    new Blob([contactsFile(all)]),
  ].map(base64))
}

/**
 * The one ZIP with every entry, for the first people of the list. Two of them get a certificate. some: only these get a card, a
 * greeting and a folder, by their place in the list. shape: of the greeting.
 */
export async function everything(count: number, language: Lang, some: number[] = [], shape: Shape = 'square') {
  const list = here.people.slice(0, count)
  const settings: Settings = {
    ...START, greeting: { ...START.greeting, shape }, certificate: { ...START.certificate, people: list.slice(0, 2).map(({ id }) => id) },
  }
  const steps: object[] = []
  const begun: Entry[] = []
  const all: Job = { ...jobFor(list, designsOf(settings, OFFICE, list, DAY)), language, progress: step => { steps.push(step) } }
  const only = some.length ? { only: some.map(i => list[i]!.id) } : {}
  const contents: Contents = {
    page: { parts: PARTS, colour: START.colour },
    cards: only,
    poster: true,
    greetings: { shape, ...only },
    folders: only,
    certificates: true,
    project: () => saveProject({ people: list, office: OFFICE, settings: START }, here.pictures), contacts: true, list: true,
  }
  const sizes = await sizesOf(all, contents), stop = new AbortController()
  const stopped = await packageZip({ ...all, signal: stop.signal, progress: () => stop.abort() }, contents).then(
    () => 'finished',
    error => (error as Error).name)
  return { zip: await base64(await packageZip(all, contents, entry => { begun.push(entry) })), sizes, steps, begun, stopped }
}

/**
 * A black page at sizes that end in the middle of a pixel, as on most screens. Gives those whose picture is not black
 * everywhere: a light line stands at the edge.
 */
export function edges(): string[] {
  const black = (w: number, h: number, bleed: number): Page => ({
    kind: 'card',
    unit: 'mm',
    w, h, bleed,
    items: [{ kind: 'shape', id: 'ground', box: { x: -bleed, y: -bleed, w: w + 2 * bleed, h: h + 2 * bleed }, fill: '#000000', radius: 0 }],
  })
  return [
    black(53.98, 85.6, 3), black(745, 40, 0), black(297, 210, 3),
  ].flatMap(page => [1.1, 1.25, 1.5, 1.75, 2.625, 300 / 25.4].filter(scale => {
    const canvas = draw(page, here.pictures, { scale, bleed: 0 })
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
    return data.some((value, i) => i % 4 < 3 && value)
  }).map(scale => `${page.w} x ${page.h}, ${scale.toFixed(3)} times as large`))
}

// ---- how long it takes with many people

/** Everyone gets a photo of their own, even if two look alike. So nothing is saved by drawing one photo twice. */
async function crowd(count: number): Promise<Person[]> {
  const many = Array.from(
    { length: count },
    (_, i): Person => ({ ...here.people[i % here.people.length]!, id: `m${i}`, number: String(1001 + i), photo: `m${i}` }))
  for (const [i, { photo }] of many.entries()) {
    if (!here.pictures.has(photo!)) {
      here.pictures.set(
        photo!,
        await loadPicture(here.pictures.get(here.people[i % here.people.length]!.photo ?? person('p1').photo!)!.file))
    }
  }
  return many
}

const MAKE: Record<string, (all: Job, settings: Settings) => Blob | Promise<Blob>> = {
  none: all => {
    checkPeople(all.people, { shown: [...FIELDS], pages: person => pagesOf(person, all).map(({ page }) => page) })
    return new Blob([])
  },
  picture: async all => new Blob([await pngOf(
    pagesOf(all.people[1]!, all).find(({ design }) => design.part === 'square')!.page,
    here.pictures) as BlobPart]),
  everyone: all => everyonePage(all, PARTS, { colour: START.colour, mobiles: true }),
  greetings: all => greetingsZip(all), cards: all => printPdf(all), web: all => webPicturesZip(all), folders: all => foldersZip(all),
  project: async ({ people }, settings) => {
    const file = await saveProject({ people, office: OFFICE, settings }, here.pictures)
    await openProject(new Uint8Array(await file.arrayBuffer()))
    return file
  },
  package: (all, settings) => packageZip(
    { ...all, designs: designsOf(START, OFFICE, all.people, DAY) },
    {
      page: { parts: PARTS, colour: START.colour },
      cards: {},
      greetings: { shape: START.greeting.shape },
      project: () => saveProject({ people: all.people, office: OFFICE, settings }, here.pictures),
    }),
}
export async function measure(count: number, file: string) {
  const people = await crowd(count)
  const settings: Settings = {
    ...START,
    changes: {
      ...onEvery('signature', { photo: { hidden: false }, logo: { hidden: false } }),
      ...onEvery('greeting', { photo: { hidden: false } }),
    },
    certificate: { ...START.certificate, people: people.map(({ id }) => id) },
  }
  const all = jobFor(people, designs(people, settings)), begin = performance.now(), { size } = await MAKE[file]!(all, settings)
  return { ms: performance.now() - begin, kilobytes: Math.round(size / 1024) }
}
