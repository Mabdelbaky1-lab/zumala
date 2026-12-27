// Work on the list itself: finding somebody, adding somebody, a new list over an old one, and what is new since the last time.
import { fieldsIn, printedIn, type Design } from './design.ts'
import { groupBy } from './groups.ts'
import { today } from './occasions.ts'
import { FIELDS, nameOf, numberOf, OFFICE_FIELDS, type Field, type Office, type Person } from './person.ts'
import { readPhone, type Country } from './phone.ts'
import { bare, clean, fold, latinDigits, type Lang } from './text.ts'
import { crc32 } from './zip.ts'

const digitsOf = (text = ''): string => latinDigits(text).replace(/\D/g, '')

/** In the order in which people look for a name: "أ. ريم" stands under ر, and "Dr. Sarah" under S. */
export function byName(people: Person[], lang: Lang): Person[] {
  const names = new Map(people.map(person => [person, bare(nameOf(person, lang))]))
  return people.toSorted((a, b) => names.get(a)!.localeCompare(names.get(b)!, lang))
}

/**
 * Everybody who fits the words. Every word must be found: in a name, a job title, the staff number, the mobile number or the
 * e-mail address. أحمد finds احمد.
 */
export function find(people: Person[], words: string): Person[] {
  const wanted = words
    .split(/\s+/)
    .map(word => (/^[\d\u0660-\u0669\u06F0-\u06F9+().-]+$/.test(word) ? digitsOf(word) : fold(word).replaceAll(' ', '')))
    .filter(Boolean)
  return people.filter(({ nameAr, nameEn, titleAr, titleEn, number, mobile, email }) => {
    const text = [nameAr, nameEn, titleAr, titleEn, number, email]
      .map(value => fold(value ?? '').replaceAll(' ', ''))
      .concat(digitsOf(mobile))
      .join('\n')
    return wanted.every(word => text.includes(word))
  })
}

/** The next free staff number, written like the others: 0131 after 0130, HR-08 after HR-07. Empty when nobody has a number. */
export function nextNumber(people: Person[]): string {
  const numbers = people.flatMap(person => {
    const [, before, digits] = /^(.*?)(\d{1,15})$/.exec(clean(numberOf(person))) ?? []
    return digits ? [{ before: before!, digits }] : []
  })
  const usual = [...groupBy(numbers, ({ before }) => before).values()].sort((a, b) => b.length - a.length)[0]
  if (!usual) return ''
  const last = usual.reduce((a, b) => (Number(b.digits) > Number(a.digits) ? b : a))
  return last.before + String(Number(last.digits) + 1).padStart(last.digits.length, '0')
}

/**
 * From the clock, so that nobody ever had this number, not even somebody who has left: ticks for certificates and what went
 * out last remember people by their id.
 */
const numberFor = (people: Person[]): number =>
  people.reduce((next, { id }) => Math.max(next, (Number(id.slice(1)) || 0) + 1), Date.now())
/** The id for somebody who is added to the list. */
export const newId = (people: Person[]): string => `p${numberFor(people)}`

const PRIVATE = /^(gmail|googlemail|hotmail|outlook|live|msn|yahoo|ymail|icloud|me|mac|aol|proton|protonmail|gmx|mail)\./
/** The address of the office on the web, as the e-mail addresses say it. Nothing when most people have a private address. */
export function webFrom(people: Person[]): string | undefined {
  const all = people.flatMap(({ email }) => /^[^\s@]+@([a-z\d-]+(?:\.[a-z\d-]+)+)$/i.exec(clean(email ?? ''))?.[1]?.toLowerCase() ?? [])
  const [usual, group] = [...groupBy(all, domain => domain)].sort((a, b) => b[1].length - a[1].length)[0] ?? ['', []]
  return usual && !PRIVATE.test(usual) && group.length > all.length / 2 ? usual : undefined
}

/** How many phone numbers are written in another way than they were typed: 0522000967 becomes +966 52 200 0967. */
export const tidyCount = (people: Person[], home?: Country): number =>
  people
    .flatMap(({ mobile, phone }) => [mobile, phone])
    .filter(number => number && readPhone(clean(number), home).show !== clean(number)).length

/**
 * A new list comes over an old one. Whoever was in the old one, by staff number, e-mail address or name, stays the same person:
 * with the photo, the languages chosen for this person, the short name, and what was called right.
 */
export function takeOver(people: Person[], before: Person[]): Person[] {
  const keys = (person: Person) =>
    [['number', numberOf(person)], ['email', person.email], ['name', person.nameAr], ['name', person.nameEn]]
      .filter(([, value]) => value)
      .map(([kind, value]) => `${kind} ${fold(value!)}`)
  const known = new Map<string, Person | undefined>() // undefined: more than one person has it, so it says nothing
  for (const person of before) for (const key of new Set(keys(person))) known.set(key, known.has(key) ? undefined : person)
  const taken = new Set<string>()
  let next = numberFor(before)
  return people.map(person => {
    const old = keys(person).map(key => known.get(key)).find(one => one && !taken.has(one.id))
    if (!old) return { ...person, id: `p${next++}` }
    taken.add(old.id)
    const { photo, version, short, smaller, right } = old, same = old.nameAr === person.nameAr && old.nameEn === person.nameEn
    return {
      ...(photo && { photo }),
      ...(version && { version }),
      ...(right && { right }),
      ...(same && { ...(short && { short }), ...(smaller && { smaller }) }),
      ...person,
      id: old.id,
    }
  })
}

// ---- since the last download

export const PIECES = ['signature', 'card', 'greeting'] as const // what everybody gets. A certificate is only for some.
export type Piece = typeof PIECES[number]

/**
 * What went out last, piece by piece, because nobody has to take all of them every time: the day, the people as they were then,
 * and a mark that says how the piece looked.
 * With one common entry a download without cards would say that new colleagues have their cards already.
 */
export type Given = Partial<Record<Piece, { day: string; people: Person[]; look: number }>>

/**
 * One mark for each kind of piece. It is another one only when everybody needs a new piece: another look or colour, another logo or
 * address, other words, and for a greeting another occasion. A change that was taken back does not count, and a ticked
 * certificate does not either.
 */
export function lookMarks(designs: Design[], office: Office): Record<Piece, number> {
  const mark = (piece: Piece): number => {
    const mine = designs.filter(({ kind, part }) => kind === piece && part !== 'chat') // another size of the same greeting
    const printed = printedIn(mine)
    const pictures = piece === 'signature' && (printed.has('logo') || printed.has('photo'))
    return crc32(new TextEncoder().encode(JSON.stringify([
      mine.map(asMarked),
      OFFICE_FIELDS.filter(field => printed.has(field)).map(field => office[field] ?? ''),
      pictures && (office.pictureFolder ?? ''),
    ])))
  }
  return { signature: mark('signature'), card: mark('card'), greeting: mark('greeting') }
}
/**
 * The marks lie in the files of version 1.0, where a design had a switch "hand" in the place of the letters. They have to come out
 * the same, or after the update everybody would be offered everything again. dress() writes the letters down also when there are none.
 */
const asMarked = (design: Design): object => Object.fromEntries(Object.entries(design).map(([key, value]) =>
  (key === 'letters' ? ['hand', value === 'kufi' ? value : value === 'hand'] : [key, value])))

type Now = { people: Person[]; office: Office; designs: Design[] }
/** After a download: these pieces have reached everybody as they are now. What did not go out keeps its old entry. */
export function givenNow({ people, office, designs }: Now, pieces: readonly Piece[], given: Given = {}, day: string = today()): Given {
  const looks = lookMarks(designs, office)
  return { ...given, ...Object.fromEntries(pieces.map(piece => [piece, { day, people, look: looks[piece] }])) }
}

/**
 * The same without those who have left the list. Whatever is saved goes through here: nobody may find a name in a file that is not in
 * its list any more. Nothing when none of these people is left, as after the list of another company.
 */
export function givenTo(people: Person[], given: Given = {}): Given | undefined {
  const here = new Set(people.map(({ id }) => id))
  const left = Object.entries(given).map(([piece, last]) => [piece, { ...last, people: last.people.filter(({ id }) => here.has(id)) }] as const)
    .filter(([, last]) => last.people.length)
  return left.length ? Object.fromEntries(left) : undefined
}

/**
 * Who needs which piece again: everybody when it never went out or looks different now, else those who are new or for whom
 * something on it has changed.
 */
export function newSince({ people, office, designs }: Now, given: Given): Record<Piece, string[]> {
  const looks = lookMarks(designs, office)
  const needed = (piece: Piece): string[] => {
    const mine = designs.filter(({ kind }) => kind === piece)
    const last = given[piece]
    const shown: string[] = ['new', 'languages', ...(piece === 'card' ? ['letters'] : []), ...fieldsIn(mine)]
    return !mine.length
      ? []
      : (!last || looks[piece] !== last.look ? people
        : changedSince(people, last.people)
          .filter(({ what }) => what.some(one => shown.includes(one)))
          .map(({ person }) => person)).map(({ id }) => id)
  }
  return { signature: needed('signature'), card: needed('card'), greeting: needed('greeting') }
}

/** new: was not in the list. languages: gets other languages now. letters: gets smaller letters on the card now, or no longer. */
export type Changed = { person: Person; what: (Field | 'new' | 'languages' | 'letters')[] }
/** Everybody who is new, or whose details are different now. then: the people as they were, for example given.card.people. */
export function changedSince(people: Person[], then: Person[]): Changed[] {
  const before = new Map(then.map(person => [person.id, person])), printed = (person: Person): Person => ({ ...person, ...person.short })
  return people.flatMap((person): Changed[] => {
    const old = before.get(person.id)
    const what = old ? FIELDS.filter(field => clean(printed(old)[field] ?? '') !== clean(printed(person)[field] ?? '')) : (['new'] as const)
    const chosen = old
      ? [
        ...(old.version !== person.version ? ['languages' as const] : []),
        ...(!old.smaller !== !person.smaller ? ['letters' as const] : []),
      ]
      : []
    return what.length + chosen.length ? [{ person, what: [...what, ...chosen] }] : []
  })
}
