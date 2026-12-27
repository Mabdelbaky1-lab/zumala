// "Download for all": one ZIP with a folder for everyone who receives something, numbered in the order in which an office works
// through them. What is not there leaves no gap in the numbers.
import type { Shape } from './design.ts'
import { everyonePage, type EveryoneOptions, type EveryoneParts } from './everyone.ts'
import { fileName } from './files.ts'
import { contactsFile, folderFiles, greetingFiles, isShared, packsItself, posterPdf, printPdf, type Job, type Step } from './handover.ts'
import { today, type Day } from './occasions.ts'
import { rowsOf } from './people.ts'
import { FIELDS, type Field, type Office, type Person } from './person.ts'
import { POSTER_FROM, posterSize } from './poster.ts'
import { FIELD_NAMES, FILE_NAMES } from './say.ts'
import type { Piece } from './staff.ts'
import type { Lang } from './text.ts'
import { writeXlsx } from './xlsx.ts'
import { ZipWriter, type FileOut } from './zip.ts'

/**
 * What goes in. Everything that is left out is not made. only: these ids, for example newSince().card. All others always hold
 * everybody.
 */
export type Contents = {
  page?: EveryoneOptions & { parts: EveryoneParts }      // for the colleagues
  cards?: { exact?: boolean; only?: string[] }           // for the print shop, or in the exact size for a card printer
  poster?: boolean                                       // the whole team, for the print shop too
  greetings?: { shape?: Shape; only?: string[] }         // for a chat, one picture for each person
  folders?: { only?: string[] }                          // everything for each person, for whoever cannot open the staff page
  certificates?: boolean                                 // to hand over, for those who get one
  project?: () => Promise<Blob>                          // for next time: the saved file
  contacts?: boolean                                     // for the phone book
  list?: boolean                                         // the corrected list, for Excel
}
export type Entry = keyof Contents

/**
 * What a download with these entries brings to everybody, for givenNow(): the staff page holds the signature and the greeting,
 * a folder all three.
 */
export const piecesIn = ({ page, cards, greetings, folders }: Contents): Piece[] =>
  [
    ...(page || folders ? ['signature' as const] : []),
    ...(cards || folders ? ['card' as const] : []),
    ...(page || greetings || folders ? ['greeting' as const] : []),
  ]

/** "Ghaima Shades 2026-12-24" */
export const packageName = (office: Office, language: Lang, day: Day = today()): string =>
  fileName([
    (language === 'ar' ? office.officeAr || office.officeEn : office.officeEn || office.officeAr) || FILE_NAMES[language].list, day,
  ].join(' '))

type Making = { entry: Entry; folder: string; weight: number; files(job: Job): AsyncIterable<FileOut> }

/** The people who get one. They are found by their id, because a corrected person is a new object. */
const chosen = (people: Person[], ids?: string[]): Person[] => people.filter(({ id }) => !ids || ids.includes(id))

/**
 * The list as it stands now, for Excel. The headings are in both languages, so it can be read here again and by everybody in
 * the office.
 */
function listFile({ people, language }: Job): Promise<Uint8Array> {
  const headings = Object.fromEntries(FIELDS.map(field => {
    const { ar, en } = FIELD_NAMES[field]
    return [field, `${ar} ${en}`]
  })) as Record<Field, string>
  return writeXlsx(rowsOf(people, headings), { sheet: FILE_NAMES[language].list, rtl: language === 'ar' })
}

function makings(
  { language, office, people, designs }: Job,
  { page, cards, poster, greetings, folders, certificates, project, contacts, list }: Contents,
): Making[] {
  const names = FILE_NAMES[language]
  const count = (only?: string[]) => chosen(people, only).length
  const shapes = designs.filter(({ kind }) => kind === 'greeting').length
  const ownBacks = designs.some(design => design.part === 'back' && !isShared(design))
  const certified = count(designs.find(({ kind }) => kind === 'certificate')?.only ?? [])
  const one = (name: string, make: (job: Job) => FileOut['data'] | Promise<FileOut['data']>) =>
    async function* (job: Job): AsyncGenerator<FileOut> { yield { name, data: await make(job) } }
  return [ // weight: about how many milliseconds it takes. Only the proportions count, for the share that is done
    page && {
      entry: 'page',
      folder: names.forColleagues,
      weight: people.length,
      files: one(`${names.page}.html`, job => everyonePage(job, page.parts, page)),
    },
    cards && count(cards.only) && {
      entry: 'cards',
      folder: names.forPrinter,
      weight: count(cards.only) * (ownBacks ? 56 : 28),
      files: one(`${names.cards}.pdf`, job => printPdf({ ...job, people: chosen(job.people, cards.only) }, 'card', !cards.exact)),
    },
    poster && people.length >= POSTER_FROM && {
      entry: 'poster',
      folder: names.forPrinter,
      weight: 90,
      files: one(`${names.poster}.pdf`, posterPdf),
    },
    greetings && count(greetings.only) && {
      entry: 'greetings',
      folder: names.forChat,
      weight: count(greetings.only) * 16 * (greetings.shape ? 1 : shapes),
      files: (job: Job) => greetingFiles({ ...job, people: chosen(job.people, greetings.only) }, greetings.shape),
    },
    folders && count(folders.only) && {
      entry: 'folders',
      folder: names.forOne,
      weight: count(folders.only) * (41 + 16 * shapes),
      files: (job: Job) => folderFiles({ ...job, people: chosen(job.people, folders.only) }),
    },
    certificates && certified && {
      entry: 'certificates',
      folder: names.toHandOver,
      weight: certified * 45,
      files: one(`${names.certificates}.pdf`, job => printPdf(job, 'certificate')),
    },
    project && {
      entry: 'project',
      folder: names.forNextTime,
      weight: 14,
      files: one(`${packageName(office, language, '')}.zumala`, project),
    },
    contacts && { entry: 'contacts', folder: names.forNextTime, weight: 1, files: one(`${names.contacts}.vcf`, contactsFile) },
    list && { entry: 'list', folder: names.forNextTime, weight: 5, files: one(`${names.list}.xlsx`, listFile) },
  ].filter(Boolean) as Making[]
}

/**
 * Makes everything one after the other. progress says which piece is being made and how much of the whole is done. begins is
 * told which entry comes next: whatever came before it is finished.
 */
export async function packageZip(job: Job, contents: Contents, begins?: (entry: Entry) => void): Promise<Blob> {
  const zip = new ZipWriter()
  const all = makings(job, contents)
  const folders = [...new Set(all.map(({ folder }) => folder))]
  const whole = all.reduce((sum, { weight }) => sum + weight, 0)
  let before = 0, last: Step | undefined
  for (const { entry, folder, weight, files } of all) {
    const progress = job.progress && ((step: Step) => job.progress!(last = { ...step, share: (before + weight * step.share) / whole }))
    begins?.(entry)
    for await (const { name, data } of files({ ...job, progress })) {
      await zip.add({ name: `${folders.indexOf(folder) + 1} ${folder}/${name}`, data })
    }
    before += weight
  }
  if (last && last.share < 1) job.progress!({ ...last, share: 1 }) // the files at the end have nothing to count
  return zip.finish()
}

type Known = { photo: number; size: number }
const between = (a: Known, b: Known, photo: number): number =>
  (b.photo > a.photo ? a.size + ((b.size - a.size) * (photo - a.photo)) / (b.photo - a.photo) : (a.size + b.size) / 2)

/** These are made for three people only, to know how large they will be for all. The poster is known, and all others are quickly made. */
const FOR_EACH: Entry[] = ['cards', 'greetings', 'folders', 'certificates']
/**
 * About how many bytes each entry will have, so that nobody has to wait for all of them. Three pieces are really made: for
 * the person with the smallest photo, the middle one and the largest one. What everybody else needs lies in between.
 */
export async function sizesOf(job: Job, contents: Contents): Promise<Partial<Record<Entry, number>>> {
  const getOne = job.designs.find(({ kind }) => kind === 'certificate')?.only ?? [], out: Partial<Record<Entry, number>> = {}
  const photoOf = ({ photo }: Person): number => (photo && job.pictures.get(photo)?.file.size) || 0
  const backs = job.designs.filter(isShared)
  const others = job.designs.filter(design => !isShared(design))
  for (const { entry, files } of makings(job, contents)) {
    const sizeFor = async (people: Person[], designs = job.designs): Promise<number> => {
      let size = 0
      for await (const { data } of files({ ...job, people, designs, progress: undefined })) size += new Blob([data as BlobPart]).size
      return size
    }
    if (entry === 'poster') {
      out.poster = posterSize(job.people, await packsItself())
      continue
    }
    if (!FOR_EACH.includes(entry)) {
      out[entry] = await sizeFor(job.people)
      continue
    }
    const only = entry === 'certificates' ? getOne : contents[entry as 'cards' | 'greetings' | 'folders']!.only
    const all = chosen(job.people, only).sort((a, b) => photoOf(a) - photoOf(b))
    const known: Known[] = []
    for (const person of [all[0]!, all[all.length >> 1]!, all.at(-1)!]) {
      known.push({ photo: photoOf(person), size: await sizeFor([person], entry === 'cards' ? others : job.designs) })
    }
    // A back that all cards share is in the file only once
    const [small, middle, large] = known as [Known, Known, Known]
    const once = entry === 'cards' && backs.length ? await sizeFor(all.slice(0, 1), backs) : 0
    const sizes = all.map(photoOf).map(photo => (photo < middle.photo ? between(small, middle, photo) : between(middle, large, photo)))
    out[entry] = Math.round(sizes.reduce((sum, size) => sum + size, once))
  }
  return out
}
