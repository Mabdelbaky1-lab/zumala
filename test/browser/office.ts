// The sample office in a real browser, read as somebody would paste it from Excel. All other files of this folder make their pages with it.
import { prepare } from '../lib/examples/flow.ts'
import { browserKit, loadFonts, type Pictures } from '../../src/lib/browser.ts'
import { fontAt } from '../../src/lib/canvas.ts'
import type { Changes } from '../../src/lib/change.ts'
import { formatOf, type Design } from '../../src/lib/design.ts'
import type { Job } from '../../src/lib/handover.ts'
import { LOOKS, lookOf } from '../../src/lib/looks.ts'
import { rowsOf } from '../../src/lib/people.ts'
import { FIELDS, type Field, type Office, type Person } from '../../src/lib/person.ts'
import { SAMPLE_OFFICE, SAMPLE_PEOPLE, samplePictures } from '../files/thirty.ts'
import { FIELD_NAMES } from '../../src/lib/say.ts'
import { designsOf, START, type Offering, type Settings } from '../../src/lib/settings.ts'
import { cutsOf } from '../../src/lib/type.ts'

export const DAY = '2026-12-24' // so that the next occasion is the same one in every year
export const OFFICE: Office = { ...SAMPLE_OFFICE, pictureFolder: 'https://www.example.com/mail' }

/** What start() has read: everybody, their pictures, and the ruler that measures with the real fonts. */
export const here = { people: [] as Person[], pictures: new Map() as Pictures, kit: browserKit(new Map()) }
export const person = (id: string): Person => here.people.find(person => person.id === id)!

/**
 * rules: the style sheet with the fonts of the project. A browser says nothing when a font is missing, it takes one of the
 * computer. Then every number here would be about another font.
 */
export async function useFonts(rules: string): Promise<void> {
  document.head.append(Object.assign(document.createElement('style'), { textContent: rules }))
  await Promise.all([loadFonts('hand'), loadFonts('kufi')])
  for (const { family, weight } of [...[...cutsOf('hand'), ...cutsOf('kufi')], { family: 'Tahoma', weight: 400 }, { family: 'Tahoma', weight: 700 }]) {
    for (const word of ['هدى', 'Huda', '0123'])
      if (!(await document.fonts.load(fontAt(family, weight), word)).length) {
        throw new Error(`No font file has "${word}" in ${family}, ${weight}`)
      }
  }
}

/** The list goes in without the names of the photos: these are matched by themselves. */
export async function start() {
  const headings = Object.fromEntries(FIELDS.map(field => [field, FIELD_NAMES[field].ar])) as Record<Field, string>
  const sample = await samplePictures()
  const list = rowsOf(SAMPLE_PEOPLE.map(({ photo: _photo, ...person }) => person), headings).map(row => row.join('\t')).join('\n')
  const files = [...sample].map(([name, { file }]) => new File([file], name)), logo = files.find(({ name }) => name === 'logo')!
  const { job, problems, count, leftOut, unsure } = await prepare(list, files.filter(file => file !== logo), logo, OFFICE, START)
  Object.assign(here, { people: job.people, pictures: job.pictures, kit: job.kit })
  const plain = (people: Person[]) => JSON.stringify(people.map(person => (['id', ...FIELDS] as const).map(key => person[key] || '')))
  return {
    people: job.people.length,
    photos: job.people.filter(({ photo }) => photo).length,
    home: job.office.home,
    count,
    leftOut,
    unsure,
    same: plain(job.people) === plain(SAMPLE_PEOPLE),
    problems: problems.map(({ person = 'all', code, sure }) => `${person} ${code}${sure ? '' : '?'}`),
  }
}

export const jobFor = (people: Person[], designs: Design[], office = OFFICE): Job => ({
  people, office, designs, pictures: here.pictures, kit: here.kit, language: 'ar',
})

/** The same change by hand on every look of one kind, and on both formats of a card. */
export const onEvery = (kind: Offering, changes: Changes): Settings['changes'] => Object.fromEntries(LOOKS[kind]
  .flatMap(({ id }) => (kind === 'card' ? ['front', 'wide.front', 'upright.front'].map(page => `card.${id}.${page}`) : [`${kind}.${id}`]))
  .map(key => [key, changes]))

/** Every look, and a card also in the other format, if it has one. */
const looksOf = (kind: Offering): object[] => LOOKS[kind].flatMap(({ id, wide, upright }): object[] =>
  [{ look: id }, ...(wide ? [{ look: id, format: 'wide' }] : []), ...(upright ? [{ look: id, format: 'upright' }] : [])])
/**
 * All looks of one kind, each with both languages, in Arabic and in English. more: other settings for this kind. people: the
 * list, because only somebody who stands in it gets a certificate.
 */
export function every(kind: Offering, more: object = {}, changes: Settings['changes'] = {}, people = here.people): Design[] {
  return (['both', 'ar', 'en'] as const).flatMap(version => looksOf(kind).flatMap(look =>
    designsOf(
      // A greeting is made in the size for a chat only when that is chosen, and then in all three
      { ...START, changes, [kind]: { ...START[kind], ...look, version, ...(kind === 'greeting' && { shape: 'chat' }), ...more } },
      OFFICE,
      people,
      DAY).filter(design => design.kind === kind)))
}
/** What a design is called in the answers of a test. */
export const titleOf = ({ kind, id, part, day, version, letters, ...size }: Design): string => {
  const isOther = kind === 'card' && formatOf(size) !== formatOf(lookOf('card', id).pages[0]!)
  return [kind, id, isOther && formatOf(size), part, day, version, letters].filter(Boolean).join(' ')
}
