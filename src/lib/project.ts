// The saved file "for next time": a ZIP with one readable JSON file and the pictures. A browser may forget, this file does not.
import type { Change, Changes } from './change.ts'
import { ROLES, type Colour } from './colour.ts'
import { PHRASES, type Letters, type Phrases } from './design.ts'
import { ListError } from './list-error.ts'
import { LOOKS } from './looks.ts'
import { isDay, OCCASIONS, type Occasion } from './occasions.ts'
import { FIELDS, OFFICE_FIELDS, type Office, type Person } from './person.ts'
import { PLANS, type Country } from './phone.ts'
import { START, type Offering, type Settings } from './settings.ts'
import { PIECES, type Given } from './staff.ts'
import { CERTIFICATE_WORDS, type Certificate, type Facts } from './words.ts'
import { openZip, ZipWriter } from './zip.ts'

/** sample: some of our invented people are still in it, and their example numbers are right. */
export type Project = { people: Person[]; office: Office; settings: Settings; given?: Given; sample?: true }
export type SavedPicture = { file: Blob; middle?: { x: number; y: number }; zoom?: number }

/** Letters in a detail of a person or the office, and in words that somebody writes for a page. The fields take as many and no more. */
export const LONGEST_DETAIL = 300
export const LONGEST_WORDS = 1000
const FORMAT = 1, MOST_PEOPLE = 10_000, MOST_BYTES = 500_000_000

export async function saveProject(project: Project, pictures: ReadonlyMap<string, SavedPicture>): Promise<Blob> {
  const zip = new ZipWriter(), all = [...pictures]
  await zip.add({
    name: 'project.json',
    data: JSON.stringify(
      { format: FORMAT, ...project, pictures: all.map(([name, { middle, zoom }]) => ({ name, middle, zoom })) },
      null,
      2),
  })
  for (const [i, [, { file }]] of all.entries()) await zip.add({ name: placeOf(i), data: file })
  return zip.finish()
}
const placeOf = (i: number): string => `pictures/${i + 1}.jpg` // some are PNG. A browser looks at the content, not at the name.

/** Is a dropped file one that was saved here? Then openProject() opens it, and openList() does not have to try. */
export function isProject(bytes: Uint8Array): boolean {
  try { return openZip(bytes).names.includes('project.json') } catch { return false }
}

/** Takes over only what it knows and what has the right form. A file from a stranger can hold anything. */
export async function openProject(bytes: Uint8Array): Promise<{ project: Project; pictures: Map<string, SavedPicture> }> {
  if (!isProject(bytes)) throw new ListError('not-saved-here')
  const zip = openZip(bytes, MOST_BYTES), pictures = new Map<string, SavedPicture>()
  let raw: unknown
  try { raw = JSON.parse(new TextDecoder().decode(await zip.read('project.json'))) } catch { throw new ListError('broken') }
  const data = record(raw), { format } = data
  if (isNumber(format) && format > FORMAT) throw new ListError('newer')
  if (format !== FORMAT) throw new ListError('not-saved-here')
  for (const [i, picture] of list(data.pictures).map(record).entries()) {
    const bytes = await zip.read(placeOf(i)), { x, y } = record(picture.middle), { zoom } = picture
    if (bytes && text(picture.name)) {
      pictures.set(text(picture.name), {
        file: new Blob([bytes as BlobPart]),
        ...(isShare(x) && isShare(y) && { middle: { x, y } }),
        ...(isNumber(zoom) && zoom >= 1 && zoom <= 3 && { zoom }),
      })
    }
  }
  const office = record(data.office), given = record(data.given), home = office.home as Country, settings = record(data.settings)
  const last = PIECES.flatMap(piece => {
    const { day, people, look } = record(given[piece])
    return isDay(day) ? [[piece, { day, people: readPeople(people), look: isWhole(look) ? look : 0 }] as const] : []
  })
  return {
    pictures,
    project: {
      people: readPeople(data.people), settings: readSettings(settings),
      office: { ...pick(office, [...OFFICE_FIELDS, 'pictureFolder'] as const), ...(Object.hasOwn(PLANS, String(home)) && { home }) },
      ...(last.length && { given: Object.fromEntries(last) }), ...yes(data, 'sample'),
    },
  }
}

function readPeople(raw: unknown): Person[] {
  const taken = new Set<string>()
  return list(raw).slice(0, MOST_PEOPLE).map(record).map((person, i) => {
    let id = /^p\d{1,15}$/.test(String(person.id)) ? String(person.id) : `p${i + 1}`
    for (let n = 1; taken.has(id); n++) id = `p${MOST_PEOPLE + i + n}`
    taken.add(id)
    const short = pick(record(person.short), ['nameAr', 'nameEn'])
    const right = Object.entries(record(person.right)).slice(0, 50).map(([code, value]) => [text(code), text(value)])
    return {
      id,
      ...pick(person, FIELDS),
      ...oneOf(person, 'version', VERSIONS),
      ...(Object.keys(short).length && { short }),
      ...(person.smaller === true && { smaller: true }),
      ...(right.length && { right: Object.fromEntries(right) }), ...yes(person, 'sample'),
    }
  })
}

const VERSIONS = ['both', 'ar', 'en'] as const, FACTS = ['reason', 'course', 'place', 'hours'] as const satisfies (keyof Facts)[]

const FORMATS = ['upright', 'wide'] as const, CODES = ['web', 'contact'] as const, SHAPES = ['square', 'chat', 'upright'] as const
/** Version 1.0 had a switch "hand" in this place, for the handwritten letters. */
const lettersIn = (raw: Known): { letters?: Letters } =>
  ({ ...(raw.hand === true && { letters: 'hand' }), ...oneOf(raw, 'letters', ['hand', 'kufi'] as const) })

function readSettings(raw: Known): Settings {
  const chosen = <K extends Offering>(kind: K) => {
    const from = record(raw[kind])
    return { from, look: text(from.look) || START[kind].look, ...oneOf(from, 'version', VERSIONS) }
  }
  const { from: _signature, ...signature } = chosen('signature')
  const { from: card, ...cards } = chosen('card')
  const { from: greeting, ...greetings } = chosen('greeting')
  const { from: certificate, ...certificates } = chosen('certificate')
  const dates = Object.entries(record(greeting.dates)).filter((entry): entry is [Occasion, string] =>
    OCCASIONS.includes(entry[0] as Occasion) && isDay(entry[1]))
  const facts = record(certificate.facts)
  const phrases = PHRASES.flatMap(phrase => [`${phrase}Ar`, `${phrase}En`] as const)
  return {
    colour: isHex(raw.colour) ? raw.colour : START.colour,
    ...(isHex(raw.second) && { second: raw.second }),
    ...yes(raw, 'plate', 'nameInLogo'),
    signature,
    card: { ...cards, ...yes(card, 'exact'), ...oneOf(card, 'format', FORMATS), ...oneOf(card, 'code', CODES) },
    greeting: {
      ...greetings,
      shape: START.greeting.shape,
      ...oneOf(greeting, 'shape', SHAPES),
      ...oneOf(greeting, 'day', OCCASIONS),
      ...(dates.length && { dates: Object.fromEntries(dates) }),
      ...(typeof greeting.dayColours === 'boolean' && { dayColours: greeting.dayColours }),
      ...lettersIn(greeting),
    },
    certificate: {
      ...certificates,
      kind: START.certificate.kind,
      ...oneOf(certificate, 'kind', Object.keys(CERTIFICATE_WORDS) as Certificate[]),
      facts: { ar: pick(record(facts.ar), FACTS, LONGEST_WORDS), en: pick(record(facts.en), FACTS, LONGEST_WORDS) },
      ...(isDay(certificate.date) && { date: certificate.date }),
      ...(typeof certificate.signer === 'string' && { signer: text(certificate.signer) }), // '' says something too: nobody signs
      people: list(certificate.people).slice(0, MOST_PEOPLE).map(id => text(id)).filter(Boolean),
      ...lettersIn(certificate),
    },
    texts: named(raw.texts, own => pick(own, phrases, LONGEST_WORDS) as Phrases),
    changes: pictureInAll(signature.look, named(raw.changes, (parts): Changes => named(parts, readChange))),
  }
}

/** A logo or a photo is switched on for the signature in every style at once. Version 1.0 knew three, so the others take it over here. */
function pictureInAll(look: string, changes: Settings['changes']): Settings['changes'] {
  const shown = Object.entries(changes[`signature.${look}`] ?? {}).flatMap(([id, { hidden, corners }]) =>
    ((id === 'logo' || id === 'photo') && hidden === false ? [[id, { hidden, ...(corners !== undefined && { corners }) }] as const] : []))
  if (!shown.length) return changes
  return { ...Object.fromEntries(LOOKS.signature.map(({ id }) => [`signature.${id}`, Object.fromEntries(shown)])), ...changes }
}

function readChange({ dx, dy, scale, color, hidden, corners, oneLine }: Known): Change {
  return {
    ...(isNumber(dx) && { dx }),
    ...(isNumber(dy) && { dy }),
    ...(isNumber(scale) && scale >= 0.3 && scale <= 3 && { scale }),
    ...((isHex(color) || ROLES.includes(color as never)) && { color: color as Colour }),
    ...(typeof hidden === 'boolean' && { hidden }), ...(isShare(corners) && { corners }), ...(typeof oneLine === 'boolean' && { oneLine }),
  }
}

type Known = Record<string, unknown>
const record = (value: unknown): Known => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Known) : {})
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
const text = (value: unknown, longest = LONGEST_DETAIL): string => (typeof value === 'string' ? value.slice(0, longest) : '')
const isNumber = (value: unknown): value is number => typeof value === 'number' && Math.abs(value) < 10_000
const isWhole = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0
const isShare = (value: unknown): value is number => isNumber(value) && value >= 0 && value <= 1
const isHex = (value: unknown): value is Colour & string => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value)
const pick = <Key extends string>(from: Known, keys: readonly Key[], longest = LONGEST_DETAIL): Partial<Record<Key, string>> =>
  Object.fromEntries(keys.filter(key => text(from[key])).map(key => [key, text(from[key], longest)])) as Partial<Record<Key, string>>
const oneOf = <Key extends string, Value extends string>(from: Known, key: Key, values: readonly Value[]): Partial<Record<Key, Value>> =>
  (values.includes(from[key] as Value) ? { [key]: from[key] } as Partial<Record<Key, Value>> : {})
const yes = <Key extends string>(from: Known, ...keys: Key[]): Partial<Record<Key, true>> =>
  Object.fromEntries(keys.filter(key => from[key] === true).map(key => [key, true])) as Partial<Record<Key, true>>
/** Entries under a name of their own, at most 100 of them. A name that JavaScript keeps for itself is no name. */
const named = <Value>(raw: unknown, read: (value: Known) => Value): Record<string, Value> =>
  Object.fromEntries(Object.entries(record(raw))
    .slice(0, 100)
    .filter(([name]) => /^[\w.]{1,40}$/.test(name) && !(name in {}))
    .map(([name, value]) => [name, read(record(value))]))
