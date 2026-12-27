// Finds out whose photo a file is, so that a person can drop a whole folder at once.
import type { Person } from './person.ts'
import { clean, fold, latinDigits } from './text.ts'

export type Matched = {
  found: Map<string, string>   // person id -> file name
  unsure: string[]             // files that fit nobody, or more than one person. The user decides.
}

/**
 * A file belongs to a person when its name is the one written in the list, the staff number, the name in either
 * language, or the first part of the e-mail address. "0101 huda.jpg" and "IMG_0101 (2).png" count as 0101, "ry0120.jpg" as RY-0120.
 * "0101/photo.jpg" says it with its folder, when nothing else lies in there.
 */
export function matchPhotos(files: string[], people: Person[]): Matched {
  const found = new Map<string, string>(), unsure: string[] = [], owners = new Map<string, Set<string>>()
  const add = (kind: string, key: string, { id }: Person) => {
    if (key) owners.set(kind + key, (owners.get(kind + key) ?? new Set()).add(id))
  }
  for (const person of people) {
    add('file ', fold(bare(person.photo ?? '')), person)
    add('number ', plainNumber(partsOf(person.number ?? '')), person)
    for (const name of [person.nameAr, person.nameEn, person.email?.split('@')[0]]) add('name ', ordered(name ?? ''), person)
  }
  // Of two photos for one person the one that the list names is taken, or else the shorter name: 0102.jpg and not 0102 (1).jpg,
  // whatever order the folder has.
  const named = (file: string) => Number(owners.has('file ' + fold(bare(file))))
  for (const file of files.toSorted((a, b) => named(b) - named(a) || a.length - b.length)) {
    const folder = file.split(/[\\/]/).at(-2) ?? '', isAlone = files.filter(other => folderOf(other) === folderOf(file)).length === 1
    const tries = [...triesFor(bare(file)), ...(folder && isAlone ? triesFor(clean(folder)) : [])]
    const [id] = tries.map(key => owners.get(key)).find(ids => ids?.size === 1) ?? []
    if (id && !found.has(id)) found.set(id, file)
    else unsure.push(file)
  }
  return { found, unsure }
}

/** What a name may mean, the surest first. */
const triesFor = (name: string): string[] => [
  'file ' + fold(name),
  'name ' + ordered(name),
  'name ' + ordered(name.replace(/[\d()]+/g, ' ')),
  ...numbersIn(name).map(number => 'number ' + number),
]
const folderOf = (file: string): string => file.replace(/[^\\/]*$/, '')
/** Without folder and ending. */
const bare = (file: string): string => clean(file.split(/[\\/]/).at(-1)!.replace(/\.[a-z\d]{2,5}$/i, ''))
/** Letters and digits apart, so that RY-0120, "ry 0120" and RY0120 are the same. */
const partsOf = (text: string): string[] => fold(text).match(/\p{L}+|\p{N}+/gu) ?? []
const plainNumber = (parts: string[]): string => parts.join(' ').replace(/^0+(?=\d+$)/, '') // 0101 and 101
/** The counters, days and times that WhatsApp, a screenshot or a second copy writes: IMG-20261224-WA0007, 2026-12-24 at 10.15.32, (2) */
const STAMPS = /IMG-\d{8}-WA\d+|\d{4}-\d\d-\d\d(\D+\d\d?\.\d\d\.\d\d(_[\da-f]{8})?)?|\(\d\d?\)$/gi
/** Everything in a file name that may be a staff number, the longest first: RY-0120 says more than 0120. */
function numbersIn(name: string): string[] {
  const parts = partsOf(latinDigits(name).replace(STAMPS, ' ')), found: string[][] = []
  for (let size = 4; size; size--) { // HR-RY-2024-0120 has four
    for (let from = 0; from + size <= parts.length; from++) found.push(parts.slice(from, from + size))
  }
  return found.map(plainNumber).filter(number => /\d/.test(number))
}
const ordered = (name: string): string => fold(name).split(' ').filter(Boolean).sort().join(' ') // "Al-Harbi Huda" is Huda Al-Harbi
