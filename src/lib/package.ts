// "Download for all": one ZIP with a folder for everyone who receives something, numbered in the order in which an office works through them. What is not there leaves no gap in the numbers.
import type { Design } from './design.ts'
import { everyonePage, type EveryoneOptions, type EveryoneParts } from './everyone.ts'
import { fileName } from './files.ts'
import { greetingFiles, printPdf, type Job, type Step } from './handover.ts'
import { today, type Day } from './occasions.ts'
import type { Office, Person } from './person.ts'
import { FILE_NAMES } from './say.ts'
import type { Piece } from './staff.ts'
import type { Lang } from './text.ts'
import { ZipWriter, type FileOut } from './zip.ts'

/** What goes in. Everything that is left out is not made. */
export type Contents = {
  page?: EveryoneOptions & { parts: EveryoneParts }      // for the colleagues. It always holds everyone.
  cards?: { exact?: boolean; only?: string[] }           // for the print shop, or in the exact size for a card printer. only: these ids, for example newSince().card
  greetings?: { shape?: 'square' | 'upright'; only?: string[] } // for a chat, one picture for each person. only: for example newSince().greeting
  project?: () => Promise<Blob>                          // for next time: the saved file
  certificates?: boolean                                 // to hand over, for those who get one
}
export type Entry = keyof Contents

/** What a download with these entries brings to everybody, for givenNow(): the staff page holds the signature and the greeting. */
export const piecesIn = ({ page, cards, greetings }: Contents): Piece[] => [...(page ? ['signature' as const] : []), ...(cards ? ['card' as const] : []), ...(page || greetings ? ['greeting' as const] : [])]

/** "Ghaima Shades 2026-12-24" */
export const packageName = (office: Office, language: Lang, day: Day = today()): string =>
  fileName([(language === 'ar' ? office.officeAr || office.officeEn : office.officeEn || office.officeAr) ?? '', day].filter(Boolean).join(' '))

type Making = { entry: Entry; folder: string; weight: number; files(job: Job): AsyncIterable<FileOut> }

/** The people who get one. They are found by their id, because a corrected person is a new object. */
const chosen = (people: Person[], ids?: string[]): Person[] => people.filter(({ id }) => !ids || ids.includes(id))

function makings({ language, office, people, designs }: Job, { page, cards, greetings, project, certificates }: Contents): Making[] {
  const names = FILE_NAMES[language], getOne = designs.find(({ kind }) => kind === 'certificate')?.only ?? [], forCards = chosen(people, cards?.only).length, forChat = chosen(people, greetings?.only).length
  const one = (name: string, blob: (job: Job) => Promise<Blob>) => async function* (job: Job): AsyncGenerator<FileOut> { yield { name, data: await blob(job) } }
  return [ // weight: how long one takes beside the others
    page && { entry: 'page', folder: names.forColleagues, weight: people.length, files: one(`${names.page}.html`, job => everyonePage(job, page.parts, page)) },
    cards && forCards && { entry: 'cards', folder: names.forPrinter, weight: forCards * 4, files: one(`${names.cards}.pdf`, job => printPdf({ ...job, people: chosen(job.people, cards.only) }, 'card', !cards.exact)) },
    greetings && forChat && { entry: 'greetings', folder: names.forChat, weight: forChat * 2, files: (job: Job) => greetingFiles({ ...job, people: chosen(job.people, greetings.only) }, greetings.shape) },
    certificates && getOne.length && { entry: 'certificates', folder: names.toHandOver, weight: getOne.length * 10, files: one(`${names.certificates}.pdf`, job => printPdf(job, 'certificate')) },
    project && { entry: 'project', folder: names.forNextTime, weight: 1, files: one(`${packageName(office, language, '')}.zumala`, project) },
  ].filter(Boolean) as Making[]
}

/** Makes everything one after the other. progress says which piece is being made and how much of the whole is done. */
export async function packageZip(job: Job, contents: Contents): Promise<Blob> {
  const zip = new ZipWriter(), all = makings(job, contents), whole = all.reduce((sum, { weight }) => sum + weight, 0)
  let before = 0, last: Step | undefined
  for (const [i, { folder, weight, files }] of all.entries()) {
    const progress = job.progress && ((step: Step) => job.progress!(last = { ...step, share: (before + weight * step.share) / whole }))
    for await (const { name, data } of files({ ...job, progress })) await zip.add({ name: `${i + 1} ${folder}/${name}`, data })
    before += weight
  }
  if (last && last.share < 1) job.progress!({ ...last, share: 1 }) // the saved file has nothing to count
  return zip.finish()
}

type Known = { photo: number; size: number }
const between = (a: Known, b: Known, photo: number): number => (b.photo > a.photo ? a.size + ((b.size - a.size) * (photo - a.photo)) / (b.photo - a.photo) : (a.size + b.size) / 2)

/**
 * About how many bytes each entry will have, so that nobody has to wait for all of them. Three pieces are really made: for
 * the person with the smallest photo, the middle one and the largest one. What everybody else needs lies in between.
 */
export async function sizesOf(job: Job, contents: Contents): Promise<Partial<Record<Entry, number>>> {
  const getOne = job.designs.find(({ kind }) => kind === 'certificate')?.only ?? [], out: Partial<Record<Entry, number>> = {}
  const photoOf = ({ photo }: Person): number => (photo && job.pictures.get(photo)?.file.size) || 0
  const isBack = ({ part }: Design): boolean => part === 'back', backs = job.designs.filter(isBack), others = job.designs.filter(design => !isBack(design))
  for (const { entry, files } of makings(job, contents)) {
    const sizeFor = async (people: Person[], designs = job.designs): Promise<number> => { let size = 0; for await (const { data } of files({ ...job, people, designs, progress: undefined })) size += data instanceof Blob ? data.size : data.length; return size }
    if (entry === 'page' || entry === 'project') { out[entry] = await sizeFor(job.people); continue }
    const all = chosen(job.people, entry === 'certificates' ? getOne : entry === 'cards' || entry === 'greetings' ? contents[entry]!.only : undefined).sort((a, b) => photoOf(a) - photoOf(b)), known: Known[] = []
    for (const person of [all[0]!, all[all.length >> 1]!, all.at(-1)!]) known.push({ photo: photoOf(person), size: await sizeFor([person], others) })
    const [small, middle, large] = known as [Known, Known, Known], once = entry === 'cards' && backs.length ? await sizeFor(all.slice(0, 1), backs) : 0 // the back of all cards is in the file only once
    out[entry] = Math.round(all.reduce((sum, person) => sum + (photoOf(person) < middle.photo ? between(small, middle, photoOf(person)) : between(middle, large, photoOf(person))), once))
  }
  return out
}
