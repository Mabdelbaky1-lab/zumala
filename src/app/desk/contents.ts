// What goes into the download, as plain data: what is ticked at the start, and what somebody has made of it. Nothing here draws, so all of
// it is tested without a browser.
import {
  givenNow, givenTo, missingFact, newSince, occasionOf, offeredUntil, POSTER_FROM, saveProject, ticked,
  type Contents, type EveryoneParts, type Font, type Given, type Job, type Person, type Piece, type SavedPicture,
} from '../../lib/index.ts'
import type { Doc } from '../contract.ts'
import { OPEN } from '../open.ts'

/** Who needs which piece again. Nothing before the first download, and then there is no such question. */
export type Fresh = Record<Piece, string[]>
export type Ticks = {
  page: boolean; cards: boolean; poster: boolean; greetings: boolean; folders: boolean; certificates: boolean; project: boolean
  contacts: boolean; list: boolean
  /** Of the staff page: the mobile numbers are in it, and the address for questions. */
  mobiles: boolean; ask: string
  onlyNew: boolean
}

export function freshOf(job: Pick<Job, 'people' | 'office' | 'designs'>, given?: Given): Fresh | undefined {
  const last = givenTo(job.people, given)
  return last && newSince(job, last)
}
/** A folder holds all three pieces, so it is made again for whoever needs one of them. */
export const foldersFor = ({ signature, card, greeting }: Fresh): string[] => [...new Set([...signature, ...card, ...greeting])]

const PERSONNEL = /\b(hr|human resources|personnel)\b|الموارد البشرية|شؤون الموظفين/i
/** Questions go to somebody whose job this is, or to nobody. */
const askFirst = (people: Person[]): string =>
  people.find(({ titleAr = '', titleEn = '', email }) => email && PERSONNEL.test(`${titleEn} ${titleAr}`))?.email ?? ''

export const canHaveCertificates = ({ people, settings }: Doc): boolean =>
  OPEN.certificate && ticked(people, settings).length > 0 && !missingFact(settings)
export const canHavePoster = ({ people }: Doc): boolean => OPEN.letters && people.length >= POSTER_FROM

export function firstTicks(doc: Doc, fresh?: Fresh): Ticks {
  return {
    page: true, cards: !fresh || fresh.card.length > 0, greetings: !fresh || fresh.greeting.length > 0,
    certificates: canHaveCertificates(doc), project: true,
    folders: false, poster: false, contacts: false, list: false,
    mobiles: false, ask: askFirst(doc.people), onlyNew: !!fresh,
  }
}

/** save: makes the file for next time. */
export function contentsOf(
  ticks: Ticks, { settings }: Pick<Doc, 'settings'>, fresh: Fresh | undefined, staff: { parts: EveryoneParts; fonts: Font[] },
  save: () => Promise<Blob>,
): Contents {
  const { colour, second, card: { exact }, greeting: { shape } } = settings, { mobiles, ask } = ticks
  const only = (ids: (fresh: Fresh) => string[]): { only?: string[] } => (ticks.onlyNew && fresh ? { only: ids(fresh) } : {})
  return {
    ...(ticks.page && { page: { ...staff, colour, second, mobiles, ask, until: offeredUntil(occasionOf(settings)), shape } }),
    ...(ticks.cards && { cards: { exact, ...only(({ card }) => card) } }),
    ...(ticks.poster && { poster: true }),
    ...(ticks.greetings && { greetings: { shape, ...only(({ greeting }) => greeting) } }),
    ...(ticks.folders && { folders: only(foldersFor) }),
    ...(ticks.certificates && { certificates: true }),
    ...(ticks.project && { project: save }),
    ...(ticks.contacts && { contacts: true }),
    ...(ticks.list && { list: true }),
  }
}

/** The file for next time already knows what goes out together with it, else the next download would offer all of it again. */
export const projectAfter = (
  { sample, ...doc }: Doc, pictures: ReadonlyMap<string, SavedPicture>, job: Job, pieces: readonly Piece[],
): Promise<Blob> =>
  saveProject({ ...doc, ...(sample && { sample }), given: givenTo(doc.people, givenNow(job, pieces, doc.given)) }, pictures)
