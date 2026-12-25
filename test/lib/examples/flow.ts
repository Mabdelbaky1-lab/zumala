// The whole way from a file to a finished job. The screens do the same, only step by step and with a person who decides.
// The checks in test/browser run through this file too, so it cannot go out of date.
import {
  browserKit, checkPeople, designsOf, fieldsIn, homeOf, loadFonts, loadLogo, loadPicture, mainSheet, matchPhotos, openList,
  openText, pagesOf, takePeople, toFix,
  type Job, type LeftOut, type Office, type Pictures, type Problem, type Settings,
} from '../../../src/lib/index.ts'

type Ready = {
  job: Job                 // everything that the outputs need: packageZip(job, …), everyonePage(job, …), printPdf(job), foldersZip(job)
  problems: Problem[]      // for the red circles: sentence(problem, people) says each one in Arabic and in English
  count: number            // "6 to fix": every cause once
  leftOut: LeftOut[]       // rows that are not people
  unsure: string[]         // photos that fit nobody, or more than one person
}

export async function prepare(list: string | Uint8Array, photos: File[], logo: File, office: Office, settings: Settings): Promise<Ready> {
  // 1. The list. A person can choose another sheet, or change the "use" of a column, before the people are taken.
  const { table, reading } = await mainSheet(typeof list === 'string' ? openText(list) : await openList(list))
  const { people: found, leftOut } = takePeople(table.rows, reading)

  // 2. The pictures. A whole folder of photos can come at once: it is matched by staff number, name or e-mail address.
  const pictures: Pictures = new Map([['logo', await loadLogo(logo)]])
  for (const photo of photos) pictures.set(photo.name, await loadPicture(photo))
  const { found: whose, unsure } = matchPhotos(photos.map(photo => photo.name), found)
  const people = found.map(person => ({ ...person, ...(whose.has(person.id) && { photo: whose.get(person.id)! }) }))

  // 3. The looks with the choices of the office. home decides how 0522000967 is read: the same digits are a mobile in Riyadh and in Dubai.
  const home = homeOf(people.map(person => person.mobile ?? '')), whole = { home, ...office, logo: 'logo' }
  const job: Job = {
    people,
    office: whole,
    designs: designsOf(settings, whole, people),
    pictures,
    kit: browserKit(pictures),
    language: 'ar',
  }

  // 4. What a careful colleague would say about the list and about the finished pages. Nothing is measured before the fonts are there.
  await loadFonts()
  const problems = checkPeople(people, {
    shown: fieldsIn(job.designs),
    home,
    hasPicture: name => pictures.has(name),
    pages: person => pagesOf(person, job).map(({ page }) => page),
  })
  return { job, problems, count: toFix(problems).length, leftOut, unsure }
}
