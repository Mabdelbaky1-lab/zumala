// Finds out whose photo a file is, so that a person can drop a whole folder at once.
import type { Person } from './person.ts'
import { clean, fold } from './text.ts'

export type Matched = {
  found: Map<string, string>   // person id -> file name
  unsure: string[]             // files that fit nobody, or more than one person. The user decides.
}

/**
 * A file belongs to a person when its name is the one written in the list, the staff number, the name in either
 * language, or the first part of the e-mail address. "0101 huda.jpg" and "IMG_0101 (2).png" count as 0101.
 */
export function matchPhotos(files: string[], people: Person[]): Matched {
  const found = new Map<string, string>(), unsure: string[] = [], owners = new Map<string, Set<string>>()
  const add = (kind: string, key: string, { id }: Person) => {
    if (key) owners.set(kind + key, (owners.get(kind + key) ?? new Set()).add(id))
  }
  for (const person of people) {
    add('file ', fold(bare(person.photo ?? '')), person)
    add('number ', plainNumber(person.number ?? ''), person)
    for (const name of [person.nameAr, person.nameEn, person.email?.split('@')[0]]) add('name ', ordered(name ?? ''), person)
  }
  // Of two photos for one person the one that the list names is taken, or else the shorter name: 0102.jpg and not 0102 (1).jpg,
  // whatever order the folder has.
  const named = (file: string) => Number(owners.has('file ' + fold(bare(file))))
  for (const file of files.toSorted((a, b) => named(b) - named(a) || a.length - b.length)) {
    const name = bare(file), numbers = name.match(/\d+/g) ?? []
    const tries = [
      'file ' + fold(name),
      'name ' + ordered(name),
      'name ' + ordered(name.replace(/[\d()]+/g, ' ')),
      ...numbers.map(number => 'number ' + plainNumber(number)),
    ]
    const [id] = tries.map(key => owners.get(key)).find(ids => ids?.size === 1) ?? []
    if (id && !found.has(id)) found.set(id, file)
    else unsure.push(file)
  }
  return { found, unsure }
}

/** Without folder and ending. */
const bare = (file: string): string => clean(file.split(/[\\/]/).at(-1)!.replace(/\.[a-z\d]{2,5}$/i, ''))
const plainNumber = (number: string): string => (/^\d+$/.test(number) ? number.replace(/^0+(?=\d)/, '') : fold(number)) // 0101 and 101
const ordered = (name: string): string => fold(name).split(' ').filter(Boolean).sort().join(' ') // "Al-Harbi Huda" is Huda Al-Harbi
