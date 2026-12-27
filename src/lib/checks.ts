// Looks over the list the way a careful colleague would. Two rules: say it in plain words, and never cry wolf.
// The sentences are in say.ts. Here is only what is wrong, where, and how sure we are.
import { isGarbled } from './decode.ts'
import { PHRASES, type Kind } from './design.ts'
import { groupBy } from './groups.ts'
import type { Logo } from './logo.ts'
import { FINEST, SMALLEST, type Item, type Page } from './page.ts'
import { FIELDS, languageOf, numberOf, type Field, type Person } from './person.ts'
import { isCut, readPhone, type Country } from './phone.ts'
import { touching } from './seen.ts'
import { signatureOf } from './signature.ts'
import { clean, fold, hasArabic, hasLatin, shortName, tidyName } from './text.ts'

export type Code =
  | 'name.ar.missing' | 'name.en.missing' | 'name.ar.letters' | 'name.en.letters' | 'name.en.form' | 'name.lost' | 'name.long'
  | 'person.twice' | 'number.missing' | 'number.twice' | 'number.zero' | 'phone.missing' | 'phone.short' | 'phone.long'
  | 'phone.letter' | 'phone.damaged' | 'phone.example' | 'mobile.twice' | 'email.missing' | 'email.broken' | 'email.twice'
  | 'email.domain' | 'title.missing' | 'photo.missing' | 'photo.unknown' | 'photo.small' | 'text.long' | 'words.long'
  | 'logo.small' | 'logo.busy' | 'code.small' | 'parts.touch' | 'parts.overlap' | 'signature.long' // about a look and not about a person

export type Problem = {
  code: Code
  person?: string        // the id. Without it, the problem belongs to the whole list.
  field: Field | 'logo' | Kind
  sure: boolean          // true: a circle in red. false: only a question, "is this right?"
  others?: string[]      // the other people it is about
  value?: string         // what stands there now
  fix?: string           // a better value for the field. One click takes it over, nothing changes by itself.
  count?: number         // digits missing, digits too many. Of a stray e-mail address: how many people have the usual ending.
  digits?: [number, number]; country?: Country // of a phone number: how many it has after the country code, and how many it needs
  // An e-mail address without @, or with a space in it. A name in capitals, in small letters, or with the family name first.
  why?: 'at' | 'space' | 'capitals' | 'small' | 'comma'
  pixels?: { has: [number, number]; needs: [number, number] } // of a picture that is too small
  part?: string          // the part of the page that shows it, for the circle there
  parts?: [string, string] // the parts that lie on top of each other or touch
}

export type Scope = {
  shown: Field[]                                 // only what is printed somewhere is checked
  home?: Country
  sample?: boolean                               // our own sample is open, or a file that was made from it: its example numbers are right
  hasPicture?: (name: string) => boolean         // is there a picture with this name?
  pages?: (person: Person) => Page[]             // the finished pages of a person. Only they show what does not fit.
}

const MOST = 0.8 // of all people have it, so the others were probably forgotten
// People with the same number, with a long name or without an e-mail address: no slip of the pen any more, but one question
// about all of them
const MANY = 5

export function checkPeople(people: Person[], { shown, home, sample, hasPicture, pages }: Scope): Problem[] {
  const problems: Problem[] = [], use = (field: Field) => shown.includes(field)
  const add = (code: Code, person: Person, field: Field, more: Partial<Problem> = {}) => problems.push({
    code,
    person: person.id,
    field,
    sure: true,
    ...(person[field] && { value: person[field] }),
    ...more,
  })

  const same = twins(people)
  const nameField = (person: Person) => (person.nameAr ? 'nameAr' : 'nameEn')
  for (const [person, { others, sure }] of same) add('person.twice', person, nameField(person), { others, sure })

  for (const person of people) {
    const { nameAr, nameEn } = person
    if (use('nameAr') && nameAr && (!hasArabic(nameAr) || isLost(nameAr))) {
      add(isLost(nameAr) ? 'name.lost' : 'name.ar.letters', person, 'nameAr')
    }
    if (use('nameEn') && nameEn && (hasArabic(nameEn) || isLost(nameEn))) {
      add(isLost(nameEn) ? 'name.lost' : 'name.en.letters', person, 'nameEn')
    } else if (use('nameEn') && nameEn && tidyName(nameEn) !== clean(nameEn)) {
      add('name.en.form', person, 'nameEn', {
        sure: false,
        fix: tidyName(nameEn),
        why: nameEn.includes(',') ? 'comma' : nameEn === nameEn.toUpperCase() ? 'capitals' : 'small',
      })
    }

    if (use('number') && isCut(person.number ?? '')) add('phone.damaged', person, 'number')
    for (const field of ['mobile', 'phone'] as const) {
      if (!use(field) || !person[field]) continue
      const { state, by, digits, country } = readPhone(person[field], home, sample)
      if (state === 'damaged') add('phone.damaged', person, field)
      if (state === 'example') add('phone.example', person, field, { ...(country && { country }) })
      if (state === 'short' || state === 'long') {
        add(`phone.${state}`, person, field, { count: by, ...(digits && { digits }), ...(country && { country }) })
      }
      if (state === 'unsure' && LETTER.test(person[field])) {
        const better = person[field].replace(/o/gi, '0').replace(/[il]/gi, '1')
        add('phone.letter', person, field, readPhone(better, home, sample).state === 'fine' ? { fix: better } : {})
      }
    }
    if (use('email') && person.email && !isEmail(person.email)) {
      const better = person.email.replace(/\s/g, '').replace(/[,،]/g, '.')
      add('email.broken', person, 'email', {
        ...(!person.email.includes('@') ? { why: 'at' } : /\s/.test(person.email) && { why: 'space' }),
        ...(isEmail(better) && { fix: better }),
      })
    }
    if (use('photo') && person.photo && hasPicture && !hasPicture(person.photo)) add('photo.unknown', person, 'photo')
  }

  missingName('nameAr', 'name.ar.missing')
  missingName('nameEn', 'name.en.missing')
  missing('number', 'number.missing', MOST)
  missing('mobile', 'phone.missing', MOST)
  missing('email', 'email.missing', MOST)
  missing('photo', 'photo.missing', 0)
  missing('titleAr', 'title.missing', MOST, 'nameAr')
  missing('titleEn', 'title.missing', MOST, 'nameEn')

  twice('number', 'number.twice', true)
  twice('mobile', 'mobile.twice', false)
  twice('email', 'email.twice', false)
  if (use('number')) for (const [person, fix] of lostZeros(people)) add('number.zero', person, 'number', { sure: false, fix })
  if (use('email')) for (const { person, fix, count } of strayDomains(people)) add('email.domain', person, 'email', { fix, count })
  if (pages) for (const person of people) {
    const found = pages(person).flatMap(page => checkPage(page, person.id)), long = found.find(({ code }) => code === 'name.long')
    const small = person.smaller || (long && isRight(person, long)) // somebody has chosen small letters for this name
    for (const problem of found) {
      // A long name is one remark for all pages. Where small letters were chosen, only a name that leaves its place even then
      // is worth another.
      if (problem.field.startsWith('name') && long && problem.code === (small ? 'name.long' : 'text.long')) continue
      problems.push(problem.field in person ? { ...problem, value: person[problem.field as Field]! } : problem)
    }
  }
  return gather(open(problems, people), people)

  /**
   * Nobody can do without a name. Only a list with names in one language is made in that language, and then the other one is
   * mentioned once.
   */
  function missingName(field: 'nameAr' | 'nameEn', code: Code): void {
    const without = people.filter(person => !person[field]), foreign = languageOf(people) === (field === 'nameAr' ? 'en' : 'ar')
    if (foreign && (use('nameAr') || use('nameEn')) && (!use(field) || without.length === people.length)) {
      problems.push({ code, field, sure: false, others: without.map(person => person.id) })
    } else if (use(field)) for (const person of without) add(code, person, field)
  }

  /**
   * A gap counts when enough others have the detail. When nobody has it, or when many have not, that is one question and not
   * thirty circles. beside: when this is missing too, that has been said already.
   */
  function missing(field: Field, code: Code, enough: number, beside?: Field): void {
    if (!use(field)) return
    const without = people.filter(person => !person[field])
    const some = people.length - without.length
    const gaps = without.filter(person => !beside || person[beside])
    if (!gaps.length || (some && some / people.length < enough)) return
    if (!some || gaps.length > MANY) problems.push({ code, field, sure: false, others: (some ? gaps : people).map(person => person.id) })
    else for (const person of gaps) add(code, person, field)
  }

  function twice(field: 'number' | 'mobile' | 'email', code: Code, sure: boolean): void {
    if (!use(field)) return
    const key = (person: Person) =>
      (field === 'mobile'
        ? readPhone(person.mobile ?? '', home).dial ?? ''
        : fold(field === 'number' ? numberOf(person) : person.email ?? ''))
    for (const group of groupBy(people.filter(key), key).values()) {
      if (group.length > MANY) problems.push({ code, field, sure, value: group[0]![field]!, others: group.map(person => person.id) })
      else if (group.length > 1) {
        for (const person of group) {
          // Said already, as long as it may be one person. Two people who are called two people still need two staff numbers.
          const isSaid = same.has(person) && !(sure && isRight(person, { code: 'person.twice', field: nameField(person), sure }))
          if (!isSaid) add(code, person, field, { sure, others: group.filter(p => p !== person).map(p => p.id) })
        }
      }
    }
  }
}

/** "????": the program that saved the file did not know Arabic. "ط®ط§ظ„": it read it with the wrong encoding. */
const isLost = (name: string): boolean => /\?{2,}|\uFFFD/.test(name) || isGarbled(name)
// One letter between digits: 05220O0967. Words like "ask reception" are no mistake.
const LETTER = /^(?=(?:\D*\d){6})[\d\s+().-]*\d\s?\p{L}\s?\d[\d\s().-]*$/u
const isEmail = (text: string): boolean =>
  /^[^\s@,،;<>()]+@[^\s@,،;<>()]+\.[^\s@,،;<>().]{2,}$/.test(text) && !(hasArabic(text) && hasLatin(text))

/**
 * The same name twice is common. It is the same person when both have one mobile number, one address or one staff number. When
 * nothing tells the two apart, it is only a question.
 */
function twins(people: Person[]): Map<Person, { others: string[]; sure: boolean }> {
  const found = new Map<Person, { others: string[]; sure: boolean }>()
  const telling = ['nameAr', 'nameEn', 'number', 'mobile', 'email', 'titleAr', 'titleEn'] as const
  const all = people.map(person => ({
    person,
    name: fold(person.nameAr || person.nameEn || ''),
    rest: telling.map(field => fold(person[field] ?? '')),
    own: [readPhone(person.mobile ?? '').dial, fold(person.email ?? ''), fold(numberOf(person))],
  }))
  for (const group of groupBy(all.filter(one => one.name), one => one.name).values()) {
    // Nobody has so many namesakes: this is a wrong column, and comparing all with all would take minutes
    if (group.length > 1_000) continue
    for (const a of group) {
      const shared = (b: typeof a) => a.own.some((one, i) => one && one === b.own[i])
      const others = group.filter(b => a !== b && (shared(b) || a.rest.every((text, i) => !text || !b.rest[i] || text === b.rest[i])))
      if (others.length) found.set(a.person, { others: others.map(b => b.person.id), sure: others.some(shared) })
    }
  }
  return found
}

/** 101 among 0102, 0103, 0104: Excel took the zero away. */
function lostZeros(people: Person[]): [Person, string][] {
  const numbers = people.map(person => person.number ?? '').filter(Boolean), lengths = groupBy(numbers, number => number.length)
  const [usual, group] = [...lengths].sort((a, b) => b[1].length - a[1].length)[0] ?? [0, []]
  if (group.length < 4
    || group.length / numbers.length < MOST
    || !group.every(n => /^\d+$/.test(n))
    || !group.some(n => n.startsWith('0'))) {
    return []
  }
  return people.filter(p => /^\d+$/.test(p.number ?? '') && p.number!.length < usual).map(p => [p, p.number!.padStart(usual, '0')])
}

/** huda@exmaple.com where everybody else has @example.com. A private address is something else and stays alone. */
function strayDomains(people: Person[]): { person: Person; fix: string; count: number }[] {
  const domain = (person: Person) => (isEmail(person.email ?? '') ? person.email!.split('@')[1]!.toLowerCase() : '')
  // An ending that was called right is right for everybody
  const all = people.filter(domain)
  const known = new Set(people.map(person => person.right?.['email.domain email']?.split('@')[1]?.toLowerCase()))
  const [usual, group] = [...groupBy(all, domain)].sort((a, b) => b[1].length - a[1].length)[0] ?? ['', []]
  if (group.length < 4 || group.length / all.length < MOST) return []
  return all
    .filter(p => domain(p) !== usual && !known.has(domain(p)) && distance(domain(p), usual) <= 2)
    .map(person => ({ person, fix: `${person.email!.split('@')[0]}@${usual}`, count: group.length }))
}

/** How many letters must be added, removed or exchanged to turn one word into the other. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return row[b.length]!
}

/**
 * What "it is right as it is" stands for: this remark about this detail, with what is written there now. A long name is one
 * question for both languages.
 */
const answer = (person: Person, { code, field }: Problem): [about: string, value: string] =>
  code === 'name.long' ? [code, [person.nameAr, person.nameEn].join(' ')] : [`${code} ${field}`, person[field as Field] ?? '']
const isRight = (person: Person, problem: Problem): boolean => {
  const [about, value] = answer(person, problem)
  return person.right?.[about] === value
}

/** What nobody has called right yet. */
function open(problems: Problem[], people: Person[]): Problem[] {
  const byId = new Map(people.map(person => [person.id, person]))
  const settled = (problem: Problem) => (id: string) => isRight(byId.get(id)!, problem)
  return problems.filter(problem => !(problem.person ? [problem.person] : problem.others)?.every(settled(problem)))
}

/**
 * "It is right as it is": remembered for everybody whom the remark is about, each with what is written there now. Something
 * else is checked again.
 */
export function accept(people: Person[], problem: Problem): Person[] {
  const { code, person, others = [] } = problem, about = new Set(code.endsWith('.twice') || !person ? [person, ...others] : [person])
  return people.map(one => (about.has(one.id) ? { ...one, right: { ...one.right, ...Object.fromEntries([answer(one, problem)]) } } : one))
}

/**
 * Everything is said once: a name that is too long in both languages is one remark, and what many people have in common is one
 * remark for all of them.
 */
function gather(problems: Problem[], people: Person[]): Problem[] {
  const place = new Map(people.map((person, i) => [person.id, i]))
  const topic = ({ code, field, parts, why, sure }: Problem) =>
    [code, code === 'name.long' ? '' : field, parts, code === 'name.en.form' && why, code === 'signature.long' && sure].join(' ')
  const different = once(problems, p => [p.person, topic(p), p.code === 'words.long' && p.part].join(' '))
  return [...groupBy(different, topic).values()].flatMap(group => (group[0]!.person && isCommon(group, people) ? [together(group)] : group))
    .sort((a, b) => (place.get(a.person ?? '') ?? -1) - (place.get(b.person ?? '') ?? -1) || Number(b.sure) - Number(a.sure))
}

const once = (problems: readonly Problem[], keyOf: (problem: Problem) => string): Problem[] =>
  [...groupBy(problems, keyOf).values()].map(([first]) => first!)

/**
 * A look is the same for everybody. Long names and names in capitals become one choice from the sixth on. Whatever else most of
 * the list has comes from one cause, such as a wrong column.
 */
function isCommon(group: Problem[], people: Person[]): boolean {
  const { code } = group[0]!
  if (code === 'parts.touch' || code === 'signature.long') return true
  return code === 'name.long' || code === 'name.en.form' ? group.length > MANY : group.length >= MANY && group.length > people.length * 0.6
}

/** One remark for all of them, with what they have in common. */
function together(group: Problem[]): Problem {
  // Most of the list twice is no coincidence
  const { code, field, parts, why, value } = group[0]!
  const sure = code === 'person.twice' || (!CHOICES.includes(code) && group.some(p => p.sure))
  return {
    code, field, sure,
    ...(parts && { parts }),
    ...(code === 'name.en.form' && { why }),
    ...(value && group.every(p => p.value === value) && { value }),
    others: [...new Set(group.map(p => p.person!))],
  }
}
/**
 * A mistake for one person, but no mistake for many: numbers for a try, photos that come later, and long names, for which there
 * is one button.
 */
const CHOICES: Code[] = ['phone.example', 'photo.unknown', 'name.long']

/**
 * What only the finished page shows: a name that fits only in letters that are hard to read, a photo that is too small for
 * printing, two parts that touch.
 */
export function checkPage(page: Page, person?: string): Problem[] {
  const paper = page.unit === 'mm'
  const of = (field: Problem['field']) => ({ field, ...(person && field !== 'logo' && field !== page.kind && { person }) })
  const found = checkSignature(page, person).concat(page.items.flatMap((item): Problem[] => {
    const at = (code: Code, field: Problem['field'], more: Partial<Problem> = {}): Problem[] => [{
      code,
      ...of(field),
      sure: true,
      part: item.id,
      ...more,
    }]
    if (item.kind === 'text') {
      const [first] = item.fields, field = first && FIELD_OF[first]
      if (item.fit !== 'too long' || !first) return []
      if (!field) return OWN.test(first) ? at('words.long', page.kind) : []
      if (!field.startsWith('name') || (page.kind !== 'card' && page.kind !== 'greeting')) return at('text.long', field)
      // These two pages can show a shorter form of the name
      return [...at('name.long', field), ...(item.size <= SMALLEST[page.unit] ? at('text.long', field) : [])]
    }
    if (item.kind === 'image' && sharpness(item, page) < (paper ? PRINT : 1)) {
      const { box, crop, full } = item, zoom = (Math.min(full.w / box.w, full.h / box.h) * box.w) / crop.w
      // A round number is easier to look for
      const needs = (size: number) => Math.ceil((size * zoom * (paper ? PRINT / 25.4 : 1)) / 10 - 1e-6) * 10
      return at(item.id === 'logo' ? 'logo.small' : 'photo.small', item.id === 'logo' ? 'logo' : 'photo', {
        pixels: { has: [full.w, full.h], needs: [needs(box.w), needs(box.h)] },
      })
    }
    if (item.kind === 'code' && paper && item.step < FINEST) return at('code.small', page.kind, { sure: false })
    return []
  }))
  // A mail has no parts that float, and a text that is too long has been named already
  if (page.kind === 'signature' || found.some(({ code }) => code.endsWith('.long'))) return found
  return found.concat(touching(page).map(parts => ({
    code: 'parts.touch',
    field: page.kind,
    sure: false,
    parts,
    ...(person && { person }),
  })))
}

/**
 * Whether a mail can show it, and whether Gmail takes it: 10,000 characters with all formatting. Who comes near is told before
 * it is too late.
 */
function checkSignature(page: Page, person?: string): Problem[] {
  if (page.kind !== 'signature') return []
  const signature = signatureOf(page, () => 'x'.repeat(90)) // the address of a picture on the web is about that long
  if ('clash' in signature) return [{ code: 'parts.overlap', field: 'signature', sure: true, parts: signature.clash }]
  return signature.length === 'fine'
    ? []
    : [{ code: 'signature.long', field: 'signature', sure: signature.length === 'too long', ...(person && { person }) }]
}

/** Dots per inch on paper that a photo needs. Print shops ask for 300, and with half of that a face at arm's length still looks sharp. */
const PRINT = 150
/** Dots per inch on paper, or picture points for each point of the page. */
const sharpness = (item: Item & { kind: 'image' }, page: Page): number => (item.crop.w / item.box.w) * (page.unit === 'mm' ? 25.4 : 1)

const FIELD_OF: Record<string, Field> = {
  nameAr: 'nameAr',
  firstAr: 'nameAr',
  restAr: 'nameAr',
  nameEn: 'nameEn',
  firstEn: 'nameEn',
  restEn: 'nameEn',
  titleAr: 'titleAr',
  titleEn: 'titleEn',
  deptAr: 'deptAr', deptEn: 'deptEn', number: 'number', mobile: 'mobile', phone: 'phone', ext: 'ext', email: 'email',
}
const OWN = new RegExp(`^(${PHRASES.join('|')})(Ar|En)$`)

/** A logo that is a photo stays in its box. The tool cannot repair that, but it says so. */
export const checkLogo = ({ logo }: { logo?: Logo }): Problem[] =>
  (logo?.ground === 'busy' ? [{ code: 'logo.busy', field: 'logo', sure: false }] : [])

// ---- working through the remarks

/**
 * One after the other for a person who works through them. A pair is one thing to do, and so is one mistake in most of the list: it
 * has no person, and it comes first. Questions and choices about the whole list have no place in it, see linesOf(), and neither
 * have remarks about a look.
 */
export function toFix(problems: readonly Problem[]): Problem[] {
  const work = problems.filter(({ person, field, sure, others }) => FIELDS.includes(field as Field) && (person || (sure && others)))
  return once(
    work,
    ({ code, field, person, others }) => [code, ...(code.endsWith('.twice') ? [person, ...others!].sort() : [field, person])].join(' '))
}

/** For the button at the head of the list: "6 to fix", and when that is done, "2 questions". */
export function countOf(problems: readonly Problem[]): { fix: number; ask: number } {
  const all = toFix(problems), fix = all.filter(({ sure }) => sure).length
  return { fix, ask: all.length - fix }
}

/**
 * The next one below this person in the list, and then again from the top, where a mistake in most of the list stands.
 * Questions wait until nothing certain is left.
 */
export function nextToFix(problems: readonly Problem[], people: Person[], after?: string): Problem | undefined {
  const place = new Map(people.map((person, i) => [person.id, i]))
  const here = place.get(after ?? '') ?? -1
  const all = toFix(problems)
  const certain = all.filter(({ sure }) => sure)
  const left = certain.length ? certain : all
  return left.find(({ person }) => (person ? place.get(person)! > here : !after)) ?? left[0]
}

/** Changes everybody whom a remark about the whole list is about, and nobody else. */
function forOthers(people: Person[], { others }: Problem, change: (person: Person) => Partial<Person>): Person[] {
  const about = new Set(others)
  return people.map(person => (about.has(person.id) ? { ...person, ...change(person) } : person))
}
/** "Use first and last name", on cards and greetings. */
export const shortenAll = (people: Person[], problem: Problem): Person[] =>
  forOthers(people, problem, ({ nameAr, nameEn }) => ({
    short: { ...(nameAr && { nameAr: shortName(nameAr) }), ...(nameEn && { nameEn: shortName(nameEn) }) },
  }))
/** "Write them all like Huda Al-Warraq". */
export const tidyAll = (people: Person[], problem: Problem): Person[] =>
  forOthers(people, problem, ({ nameEn = '' }) => ({ nameEn: tidyName(nameEn) }))
/** "Remove the second one": of the rows for one person the second goes, whichever of them the remark was opened from. */
export function withoutSecond(people: Person[], { person, others = [] }: Problem): Person[] {
  const second = people.filter(({ id }) => id === person || others.includes(id))[1]
  return people.filter(one => one !== second)
}

/**
 * The part of a page that a circle goes around. For a photo that is missing it is what stands in its place. A name that is
 * missing has no place, so nothing is circled there.
 */
export function circleOn(page: Page, { part, parts, field }: Problem): string | undefined {
  const called = (name?: string) => page.items.find(item => item.id === name || item.id.replace(/(Ar|En)$/, '') === name)
  const shows = page.items.find(item => (item.kind === 'text' ? item.fields.some(detail => FIELD_OF[detail] === field) : item.id === field))
  return (called(part)
    ?? called(parts?.[0])
    ?? shows
    ?? (field === 'photo' ? ['initial', 'tile', 'band', 'strip'].map(called).find(Boolean) : undefined))?.id
}
