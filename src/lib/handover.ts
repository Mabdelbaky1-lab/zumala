// What the office gives away: signatures, a folder for each colleague, pictures for a chat, and one PDF for the print shop.
import { draw, pause, pictureForMail, pngOf, type Pictures } from './browser.ts'
import { contactCard } from './contact.ts'
import { forPerson, type Design, type Part } from './design.ts'
import { fileName, unique } from './files.ts'
import { layout, type Kit } from './layout.ts'
import type { ImageItem, Page } from './page.ts'
import { PdfWriter, type RawPicture } from './pdf.ts'
import { detailsOf, nameOf, numberOf, type Details, type Office, type Person } from './person.ts'
import { pixelsOf } from './png.ts'
import { FILE_NAMES } from './say.ts'
import { outlookFile, signatureOf, type Signature } from './signature.ts'
import type { Lang } from './text.ts'
import { DAYS } from './words.ts'
import { join, ZipWriter, type FileOut } from './zip.ts'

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

/** What a page says about a person: on a card and a greeting the short name, if there is one. The back of a card names nobody, so it is the same for everyone. */
export const detailsFor = (person: Person, { kind, part }: Pick<Design, 'kind' | 'part'>, office: Office): Details =>
  detailsOf(part === 'back' ? { id: '' } : kind === 'card' || kind === 'greeting' ? { ...person, ...person.short } : person, office)

/** Every page of one person. The previews, the checks and all files start here. */
export const pagesOf = (person: Person, { designs, office, kit }: Pick<Job, 'designs' | 'office' | 'kit'>): { design: Design; page: Page }[] =>
  designs.filter(({ only }) => !only || only.includes(person.id)).map(design => ({ design, page: layout(forPerson(design, person), detailsFor(person, design, office), kit) }))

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
  const { office, pictures } = job, designs = job.designs.filter(design => design.kind === 'signature'), kit = where === 'none' ? { ...job.kit, picture: () => undefined } : job.kit
  const pageOf = (person: Person) => pagesOf(person, { designs, office, kit })[0]?.page
  const folder = where === 'web' ? (office.pictureFolder ?? '').replace(/\/*$/, '/') : '', addresses = new Map<string, string>(), files = new Map<string, Uint8Array>()
  for await (const person of oneByOne(job, 'signature')) {
    // On the page for everyone a colleague types a mobile number, or takes it out. A photo beside it may then be cut higher or lower.
    const ways = where === 'web' ? [person, { ...person, mobile: person.mobile ? '' : '+966 50 000 0000' }] : [person]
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
  const photo = new Uint8Array(await pictures.get(src)!.file.arrayBuffer()), cut = new TextEncoder().encode(JSON.stringify([box.w, box.h, crop, radius, ink]))
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', join([photo, cut]) as BufferSource))
  return `${id}-${Array.from(hash.subarray(0, 8), byte => byte.toString(16).padStart(2, '0')).join('')}.png`
}

/** The pictures of all signatures, for the public folder of the office. The address can still be unknown. */
export async function webPicturesZip(job: Job): Promise<Blob> {
  const zip = new ZipWriter()
  for (const picture of (await signaturesOf(job, 'web')).pictures) await zip.add(picture)
  return zip.finish()
}
export const isWebFolder = (address = ''): boolean => /^https:\/\/[^\s"'<>]+$/.test(address)

// ---- files

/** "0102 Huda Al-Warraq هدى الوراق": found by number and by name, in both languages. */
const calledIn = (person: Person): string => fileName([numberOf(person), person.nameEn, person.nameAr].filter(Boolean).join(' ') || nameOf(person))

/** A ZIP with one folder for each colleague: signature, card, greetings and contact. With one person it is "only for Huda". */
export async function foldersZip(job: Job): Promise<Blob> {
  const zip = new ZipWriter(), names = FILE_NAMES[job.language], folders = new Set<string>()
  const where: Where = isWebFolder(job.office.pictureFolder) ? 'web' : 'beside', signatures = await signaturesOf({ ...job, progress: undefined }, where)
  for await (const person of oneByOne(job, 'folder')) {
    const folder = unique(calledIn(person), folders), signature = signatures.of(person)
    if (signature) {
      await zip.add({ name: `${folder}/${names.signature}.htm`, data: outlookFile(signature, nameOf(person, job.language)) })
      await zip.add({ name: `${folder}/${names.signature}.txt`, data: '\uFEFF' + signature.text })
      if (where === 'beside') for (const picture of signatures.pictures) if (signature.html.includes(picture.name)) await zip.add({ ...picture, name: `${folder}/${picture.name}` })
    }
    for (const { design, page } of pagesOf(person, { ...job, designs: job.designs.filter(({ kind }) => kind !== 'signature') })) {
      const title = [names[design.kind], design.part && names[design.part]].filter(Boolean).join(' - ')
      await zip.add({ name: `${folder}/${title}.png`, data: await pngOf(page, job.pictures, page.unit === 'px' ? {} : { dpi: PRINT_DPI[design.kind as keyof typeof PRINT_DPI] }) })
    }
    await zip.add({ name: `${folder}/${names.contact}.vcf`, data: contactCard(detailsOf(person, job.office), job.language) })
  }
  return zip.finish()
}

/** The greetings as pictures, named after the people and the occasion: ready to be sent on in a chat. shape: only this one. */
export async function* greetingFiles(job: Job, shape?: Part): AsyncGenerator<FileOut> {
  const designs = job.designs.filter(({ kind, part }) => kind === 'greeting' && (!shape || part === shape)), taken = new Set<string>(), names = FILE_NAMES[job.language]
  for await (const person of oneByOne(job, 'greeting')) for (const { design, page } of pagesOf(person, { ...job, designs })) {
    const day = design.day && DAYS[design.day].name[job.language], title = [calledIn(person), day].filter(Boolean).join(', ') + (designs.length > 1 && design.part ? ` - ${names[design.part]}` : '')
    yield { name: `${unique(title, taken)}.png`, data: await pngOf(page, job.pictures) }
  }
}
export async function greetingsZip(job: Job, shape?: Part): Promise<Blob> {
  const zip = new ZipWriter()
  for await (const file of greetingFiles(job, shape)) await zip.add(file)
  return zip.finish()
}

/** All cards in one PDF, front and back in turn. For a print shop with bleed, for a card printer in the office in the exact size. Certificates have one page for each person who gets one. */
export async function printPdf(job: Job, kind: 'card' | 'certificate' = 'card', withBleed = kind === 'card'): Promise<Blob> {
  const designs = job.designs.filter(design => design.kind === kind), getOne = job.people.filter(({ id }) => designs.some(({ only }) => !only || only.includes(id)))
  const pdf = new PdfWriter(FILE_NAMES[job.language][kind === 'card' ? 'cards' : 'certificates']), backs = new Map<Design, Uint8Array | RawPicture>()
  for await (const person of oneByOne({ ...job, people: getOne }, kind)) for (const { design, page } of pagesOf(person, { ...job, designs })) {
    const bleed = withBleed ? page.bleed : 0, picture = backs.get(design) ?? printPicture(page, job.pictures, PRINT_DPI[kind], bleed)
    if (design.part === 'back' && !backs.has(design)) backs.set(design, await picture)
    await pdf.add({ w: page.w, h: page.h, bleed, picture: await picture })
  }
  return pdf.finish()
}

/** One page as a print file, for example the poster of the whole team. Several pages come one after the other. */
export async function pagePdf(pages: Page | Page[], pictures: Pictures, title: string, withBleed = false): Promise<Blob> {
  const pdf = new PdfWriter(title)
  for (const page of [pages].flat()) {
    const bleed = withBleed ? page.bleed : 0
    await pdf.add({ w: page.w, h: page.h, bleed, picture: await printPicture(page, pictures, dpiFor(page, bleed), bleed) })
  }
  return pdf.finish()
}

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
export async function* oneByOne({ people, progress, signal }: Pick<Job, 'people' | 'progress' | 'signal'>, what: Step['what']): AsyncGenerator<Person> {
  for (const [i, person] of people.entries()) {
    signal?.throwIfAborted()
    yield person
    progress?.({ what, done: i + 1, all: people.length, share: (i + 1) / people.length })
    await pause()
  }
}
