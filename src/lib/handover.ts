// What the office gives away: signatures, a folder for each colleague, pictures for a chat, and one PDF for the print shop.
import { draw, pictureForMail, pngOf, type Pictures } from './browser.ts'
import { contactCard } from './contact.ts'
import { forPerson, type Design, type Part } from './design.ts'
import { fileName, unique } from './files.ts'
import { layout, type Kit } from './layout.ts'
import type { ImageItem, Page } from './page.ts'
import { PdfWriter, type RawPicture } from './pdf.ts'
import { detailsOf, nameOf, numberOf, type Details, type Office, type Person } from './person.ts'
import { pixelsOf } from './png.ts'
import { teamSheets } from './poster.ts'
import { FILE_NAMES } from './say.ts'
import { outlookFile, signatureOf, type Signature } from './signature.ts'
import type { Lang } from './text.ts'
import { CLOTH, DAYS } from './words.ts'
import { join, pause, ZipWriter, type FileOut } from './zip.ts'

export type Job = {
  people: Person[]
  office: Office
  designs: Design[]                                   // from designsOf()
  pictures: Pictures
  kit: Kit
  language: Lang                                      // for the names of files and folders
  progress?: (step: Step) => void
  signal?: AbortSignal                                // Stop
}
/** what: the kind of piece that is being made, for example the card 18 of 30. share: how much of the whole work is done, from 0 to 1. */
export type Step = { what: 'signature' | 'folder' | 'card' | 'greeting' | 'certificate' | 'page'; done: number; all: number; share: number }

/** A card has small letters. A whole A4 page at 600 dpi would be 36 million pixels, more than an iPhone can draw. */
export const PRINT_DPI = { card: 600, certificate: 300, poster: 200 }
/** The same for one page. A poster of A1 is drawn a little coarser, because an iPhone stops at 16.7 million pixels. */
export const dpiFor = ({ kind, w, h }: Pick<Page, 'kind' | 'w' | 'h'>, bleed = 0): number =>
  Math.min(PRINT_DPI[kind as keyof typeof PRINT_DPI], Math.floor(25.4 * Math.sqrt(16_700_000 / ((w + 2 * bleed) * (h + 2 * bleed)))))

/**
 * What a page says about a person: on a card and a greeting the short name, if there is one. The back of a card names nobody, but a code
 * on it can hold the contact of its person. Without an address or a name there is no code.
 */
export function detailsFor(
  person: Person, { kind, part, code, hideMobile }: Pick<Design, 'kind' | 'part' | 'code' | 'hideMobile'>, office: Office,
): Details {
  const named = kind === 'card' || kind === 'greeting' ? { ...person, ...person.short } : person
  if (part !== 'back') return detailsOf(named, office)
  if (code !== 'contact') {
    const details = detailsOf({ id: '' }, office)
    return code && details.web ? { ...details, code, codeWeb: code } : details
  }
  const details = detailsOf({ ...named, ...(hideMobile && { mobile: '' }) }, office)
  return details.nameAr || details.nameEn ? { ...details, code, codeContact: code } : details
}
/** One back serves everybody, unless each has its own contact on it. Then a print shop needs it only once. */
export const isShared = ({ part, code }: Pick<Design, 'part' | 'code'>): boolean => part === 'back' && code !== 'contact'

/** Every page of one person. The previews, the checks and all files start here. */
export const pagesOf = (
  person: Person, { designs, office, kit }: Pick<Job, 'designs' | 'office' | 'kit'>,
): { design: Design; page: Page }[] => designs
  .filter(({ only }) => !only || only.includes(person.id))
  .map(design => ({ design, page: layout(forPerson(design, person), detailsFor(person, design, office), kit) }))

// ---- the signature and its pictures

/**
 * A mail program has to find the pictures of a signature somewhere.
 * web: in the public folder of the office. beside: next to the .htm file, for the Signatures folder of classic Outlook.
 * none: the signature closes the gap, and the colleague puts the logo in by hand.
 */
export type Where = 'web' | 'beside' | 'none'

export type Signatures = {
  of(person: Person): Signature | undefined
  pictures: FileOut[]
  addresses: Map<string, string>   // cutOf(picture) -> its address in the signature
}
/** One picture in a signature: which one it is, and how it is cut. */
export const cutOf = ({ src, ink = '', box, crop, radius }: ImageItem): string => JSON.stringify([src, ink, box.w, box.h, crop, radius])

/** The signatures of everybody, and the pictures in them, cut to size. */
export async function signaturesOf(job: Job, where: Where): Promise<Signatures> {
  const { office, pictures } = job
  const designs = job.designs.filter(design => design.kind === 'signature')
  const kit = where === 'none' ? { ...job.kit, picture: () => undefined } : job.kit
  const pageOf = (person: Person) => pagesOf(person, { designs, office, kit })[0]?.page
  const folder = where === 'web' ? (office.pictureFolder ?? '').replace(/\/*$/, '/') : ''
  const addresses = new Map<string, string>()
  const files = new Map<string, Uint8Array>()
  for await (const person of oneByOne(job, 'signature')) {
    // On the page for everyone a colleague types a mobile number, or takes it out. A photo beside it may then be cut higher or lower.
    const ways = where === 'web' ? [person, { ...person, mobile: person.mobile ? '' : '+966 00 000 0000' }] : [person]
    for (const item of ways.flatMap(way => pageOf(way)?.items ?? [])) {
      if (item.kind !== 'image' || addresses.has(cutOf(item))) continue
      const name = await nameFor(item, pictures)
      addresses.set(cutOf(item), folder + name)
      if (!files.has(name)) files.set(name, new Uint8Array(await (await pictureForMail(item, pictures)).arrayBuffer()))
    }
  }
  return {
    of(person) {
      const page = pageOf(person), signature = page && signatureOf(page, item => addresses.get(cutOf(item)))
      return signature && 'html' in signature ? signature : undefined
    },
    pictures: [...files].map(([name, data]) => ({ name, data })), addresses,
  }
}

/**
 * The name follows from the photo and from how it is cut. Nobody can guess it, a new photo gets a new name, and signatures
 * that are made next month still find the files that are on the web today. The drawn picture would not do for this:
 * a browser does not draw the same photo twice in exactly the same way.
 */
async function nameFor({ id, src, ink, box, crop, radius }: ImageItem, pictures: Pictures): Promise<string> {
  const photo = new Uint8Array(await pictures.get(src)!.file.arrayBuffer())
  const cut = new TextEncoder().encode(JSON.stringify([box.w, box.h, crop, radius, ink]))
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', join([photo, cut]) as BufferSource))
  return `${id}-${Array.from(hash.subarray(0, 8), byte => byte.toString(16).padStart(2, '0')).join('')}.png`
}

/** The pictures of all signatures, for the public folder of the office. The address can still be unknown. */
export const webPicturesZip = async (job: Job): Promise<Blob> => zipOf((await signaturesOf(job, 'web')).pictures)
export const isWebFolder = (address = ''): boolean => /^https:\/\/[^\s"'<>]+$/.test(address)

// ---- files

async function zipOf(files: Iterable<FileOut> | AsyncIterable<FileOut>): Promise<Blob> {
  const zip = new ZipWriter()
  for await (const file of files) await zip.add(file)
  return zip.finish()
}

/** "0102 Huda Al-Warraq هدى الوراق": found by number and by name, in both languages. rest: what stands behind it. */
const calledIn = (person: Person, rest?: string): string =>
  fileName([numberOf(person), person.nameEn, person.nameAr].filter(Boolean).join(' ') || nameOf(person), rest)

/** What one picture shows, beside the others of the same person: "Staff card - front". */
const titleOf = ({ kind, part }: Design, language: Lang): string =>
  [FILE_NAMES[language][kind], part && FILE_NAMES[language][part]].filter(Boolean).join(' - ')

/** A piece as a picture. A card and a certificate have their exact size, without the edge that a print shop cuts away. */
const pictureOf = (page: Page, pictures: Pictures): Promise<Uint8Array> =>
  pngOf(page, pictures, page.unit === 'px' ? {} : { dpi: dpiFor(page), bleed: 0 })

/** One folder for each colleague: signature, card, greetings, certificate and contact. */
export async function* folderFiles(job: Job): AsyncGenerator<FileOut> {
  const { office, designs, pictures, language } = job, names = FILE_NAMES[language], folders = new Set<string>()
  const where: Where = isWebFolder(office.pictureFolder) ? 'web' : 'beside'
  const signatures = await signaturesOf({ ...job, progress: undefined }, where)
  for await (const person of oneByOne(job, 'folder')) {
    const folder = unique(calledIn(person), folders), signature = signatures.of(person)
    if (signature) {
      yield { name: `${folder}/${names.signature}.htm`, data: outlookFile(signature, nameOf(person, language)) }
      yield { name: `${folder}/${names.signature}.txt`, data: '\uFEFF' + signature.text }
      if (where === 'beside') {
        for (const { name, data } of signatures.pictures) if (signature.html.includes(name)) yield { name: `${folder}/${name}`, data }
      }
    }
    for (const { design, page } of pagesOf(person, { ...job, designs: designs.filter(({ kind }) => kind !== 'signature') })) {
      yield { name: `${folder}/${titleOf(design, language)}.png`, data: await pictureOf(page, pictures) }
    }
    yield { name: `${folder}/${names.contact}.vcf`, data: contactCard(detailsOf(person, office), language) }
  }
}
/** The same as a ZIP. With one person in the job it is "Download for this person only". */
export const foldersZip = (job: Job): Promise<Blob> => zipOf(folderFiles(job))

/** The greetings as pictures, named after the people and the occasion: ready to be sent on in a chat. shape: only this one. */
export async function* greetingFiles(job: Job, shape?: Part): AsyncGenerator<FileOut> {
  const { pictures, language } = job
  const designs = job.designs.filter(({ kind, part }) => kind === 'greeting' && (!shape || part === shape))
  const taken = new Set<string>()
  for await (const person of oneByOne(job, 'greeting')) {
    for (const { design: { day, part }, page } of pagesOf(person, { ...job, designs })) {
      const rest = `, ${DAYS[day!].name[language]}${designs.length > 1 ? ` - ${FILE_NAMES[language][part!]}` : ''}`
      yield { name: `${unique(calledIn(person, rest), taken)}.png`, data: await pictureOf(page, pictures) }
    }
  }
}
export const greetingsZip = (job: Job, shape?: Part): Promise<Blob> => zipOf(greetingFiles(job, shape))

/** All cards as pictures: every front, named after the person, and the back once, unless each person has an own one. */
async function* cardFiles(job: Job): AsyncGenerator<FileOut> {
  const { pictures, language } = job
  const cards = job.designs.filter(({ kind }) => kind === 'card')
  const designs = cards.filter(design => !isShared(design))
  const taken = new Set<string>()
  for await (const person of oneByOne(job, 'card')) {
    const name = unique(calledIn(person), taken)
    for (const { design: { part }, page } of pagesOf(person, { ...job, designs })) {
      const title = part === 'back' ? fileName(name, ` - ${FILE_NAMES[language].back}`) : name
      yield { name: `${title}.png`, data: await pictureOf(page, pictures) }
    }
  }
  for (const { design, page } of pagesOf({ id: '' }, { ...job, designs: cards.filter(isShared) })) {
    yield { name: `${titleOf(design, language)}.png`, data: await pictureOf(page, pictures) }
  }
}
export const cardsZip = (job: Job): Promise<Blob> => zipOf(cardFiles(job))

/**
 * All cards in one PDF, front and back in turn. For a print shop with bleed, for a card printer in the office in the exact
 * size. Certificates have one page for each person who gets one.
 */
export async function printPdf(job: Job, kind: 'card' | 'certificate' = 'card', withBleed = kind === 'card'): Promise<Blob> {
  const designs = job.designs.filter(design => design.kind === kind)
  const getOne = job.people.filter(({ id }) => designs.some(({ only }) => !only || only.includes(id)))
  const pdf = new PdfWriter(FILE_NAMES[job.language][kind === 'card' ? 'cards' : 'certificates'])
  const backs = new Map<Design, Uint8Array | RawPicture>()
  for await (const person of oneByOne({ ...job, people: getOne }, kind)) {
    for (const { design, page } of pagesOf(person, { ...job, designs })) {
      const bleed = withBleed ? page.bleed : 0, picture = backs.get(design) ?? printPicture(page, job.pictures, PRINT_DPI[kind], bleed)
      if (isShared(design) && !backs.has(design)) backs.set(design, await picture)
      await pdf.add({ w: page.w, h: page.h, bleed, picture: await picture })
    }
  }
  return pdf.finish()
}

/**
 * The whole team on one sheet, a band for each colleague. A large team needs several. The colours are those of the company:
 * every piece has them, except a greeting in the colours of the day.
 */
export function posterPages({ people, office, designs, kit }: Pick<Job, 'people' | 'office' | 'designs' | 'kit'>): Page[] {
  const { colours } = designs.find(({ kind }) => kind !== 'greeting')!
  return teamSheets(people).looks.map(look =>
    layout({ ...look, version: 'both', colours, texts: CLOTH, plate: false }, detailsOf({ id: '' }, office), kit))
}
export const posterPdf = (job: Job): Promise<Blob> => pagePdf(posterPages(job), job.pictures, FILE_NAMES[job.language].poster)

/** One page as a print file. Several pages come one after the other. */
export async function pagePdf(pages: Page | Page[], pictures: Pictures, title: string, withBleed = false): Promise<Blob> {
  const pdf = new PdfWriter(title)
  for (const page of [pages].flat()) {
    const bleed = withBleed ? page.bleed : 0
    await pdf.add({ w: page.w, h: page.h, bleed, picture: await printPicture(page, pictures, dpiFor(page, bleed), bleed) })
  }
  return pdf.finish()
}

/** Safari saves every picture with transparency, which a PDF cannot take over. So we pack its points, and the file has another size. */
export const packsItself = async (): Promise<boolean> =>
  !pixelsOf(await pngOf({ kind: 'poster', unit: 'mm', w: 1, h: 1, bleed: 0, items: [] }, new Map()))

async function printPicture(page: Page, pictures: Pictures, dpi: number, bleed: number): Promise<Uint8Array | RawPicture> {
  const png = await pngOf(page, pictures, { dpi, bleed })
  if (pixelsOf(png)) return png
  const canvas = draw(page, pictures, { dpi, bleed }), { width: w, height: h } = canvas // a browser that always saves transparency
  const rgba = canvas.getContext('2d')!.getImageData(0, 0, w, h).data, rgb = new Uint8Array(w * h * 3)
  for (let i = 0, at = 0; i < rgba.length; i += 4) { rgb[at++] = rgba[i]!; rgb[at++] = rgba[i + 1]!; rgb[at++] = rgba[i + 2]! }
  return { w, h, rgb }
}

/** The whole office for the phone book, as one file. */
export const contactsFile = ({ people, office, language }: Pick<Job, 'people' | 'office' | 'language'>): string =>
  people.map(person => contactCard(detailsOf(person, office), language)).join('')

/** Between two people the page can breathe: a click on Stop is heard, and typing stays smooth. */
export async function* oneByOne(
  { people, progress, signal }: Pick<Job, 'people' | 'progress' | 'signal'>,
  what: Step['what'],
): AsyncGenerator<Person> {
  for (const [i, person] of people.entries()) {
    signal?.throwIfAborted()
    yield person
    progress?.({ what, done: i + 1, all: people.length, share: (i + 1) / people.length })
    await pause()
  }
}
