// The list is read the way a careful colleague would read it: every mistake once, at the right person, in plain words, and no false alarms.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  accept, checkLogo, checkPage, checkPeople, circleOn, countOf, nextToFix, toFix, type Code, type Problem,
} from '../../src/lib/checks.ts'
import { forPerson, type Layer } from '../../src/lib/design.ts'
import { fileName } from '../../src/lib/files.ts'
import { layout } from '../../src/lib/layout.ts'
import { detailsOf, FIELDS, languageOf, type Field, type Person } from '../../src/lib/person.ts'
import { detailsFor } from '../../src/lib/handover.ts'
import { SAMPLE_OFFICE, SAMPLE_PEOPLE } from '../files/thirty.ts'
import {
  ADJUSTED, colleagues, EVERYONE, FIELD_NAMES, FILE_NAMES, hiddenRows, INCLUDE_HIDDEN, inDays, LEFT_OUT, mendedIn, MOON,
  namesFound, noName, PROGRAMS, promised, question, sentence, tidied, TROUBLE, yourGreeting,
} from '../../src/lib/say.ts'
import { designsOf, START } from '../../src/lib/settings.ts'
import { nextNumber } from '../../src/lib/staff.ts'
import { card, dressed, mail, pageOf, paper, text, textsOf, usual } from './kit.ts'

/** Eight people without a single mistake, with the numbers of our sample. Every test spoils one thing and looks for exactly that. */
const office = (): Person[] => SAMPLE_PEOPLE.slice(0, 6).concat(SAMPLE_PEOPLE.slice(12, 14)).map(({ nameAr, nameEn }, i) => ({
  id: `p${i + 1}`,
  nameAr,
  nameEn,
  titleAr: 'محاسب',
  titleEn: 'Accountant',
  number: `010${i + 1}`,
  mobile: `+966 00 123 450${i}`,
  email: `${nameEn!.split(' ')[0]!.toLowerCase()}@example.com`,
  photo: `p${i + 1}.jpg`,
}))
const find = (change: (people: Person[]) => void, more = {}): Problem[] => {
  const people = office()
  change(people)
  return checkPeople(people, { shown: [...FIELDS], sample: true, ...more })
}
const codes = (problems: Problem[]) =>
  problems.map(({ person = 'list', code, field, sure }) => `${person} ${code} ${field}${sure ? '' : ' ?'}`)

test('a clean list gives no remark at all', () => {
  assert.deepEqual(find(() => {}), [])
})

test('two people with one name and one staff number: called two people, they still need two staff numbers', () => {
  const people = office()
  people.push({ ...people[1]!, id: 'p9', mobile: '+966 00 123 4599', email: 'other@example.com', titleAr: 'سائق', titleEn: 'Driver' })
  const look = (list: Person[]) => checkPeople(list, { shown: [...FIELDS], sample: true })
  const [twice] = look(people)
  assert.equal(twice!.code, 'person.twice')
  const two = accept(people, twice!), left = look(two)
  assert.deepEqual(codes(left), ['p2 number.twice number', 'p9 number.twice number'])
  assert.deepEqual(countOf(left), { fix: 1, ask: 0 })
  assert.deepEqual(look(accept(two, left[0]!)), [], 'and that can be right, too')
  assert.deepEqual(look(two.map(one => (one.id === 'p9' ? { ...one, number: '0140' } : one))), [])
})

test('each mistake is found once, at the right person and field', () => {
  const cases: [(p: Person[]) => void, string[]][] = [
    [p => { delete p[2]!.nameAr }, ['p3 name.ar.missing nameAr']],
    // The title in the same language is not a second mistake
    [p => { delete p[2]!.nameEn; delete p[2]!.titleEn }, ['p3 name.en.missing nameEn']],
    [p => { p[2]!.nameAr = 'Khalid' }, ['p3 name.ar.letters nameAr']],
    [p => { p[2]!.nameEn = 'خالد' }, ['p3 name.en.letters nameEn']],
    [p => { p[2]!.nameAr = '???? ???????' }, ['p3 name.lost nameAr']],
    [p => { p[2]!.nameAr = 'ط®ط§ظ„ ط§ظ„ط­طط§' }, ['p3 name.lost nameAr']], // letters that another program garbled, and nobody can put right
    [p => { p[2]!.nameAr = 'Ø®Ø§Ù Ø§Ù„Ø' }, ['p3 name.lost nameAr']],
    [p => { p[2]!.nameEn = 'KHALID AL-HADDAD' }, ['p3 name.en.form nameEn ?']],
    [p => { p[2]!.nameEn = 'khalid al-haddad' }, ['p3 name.en.form nameEn ?']],
    [p => { p[2]!.nameEn = 'Al-Haddad, Khalid' }, ['p3 name.en.form nameEn ?']],
    [p => { p[3]!.mobile = '+966 00 123 456' }, ['p4 phone.short mobile']],
    [p => { p[3]!.mobile = '+966 00 123 45678' }, ['p4 phone.long mobile']],
    [p => { p[3]!.mobile = '05220O0967' }, ['p4 phone.letter mobile']],
    [p => { p[3]!.phone = '9.66E+11' }, ['p4 phone.damaged phone']],
    [p => { p[3]!.mobile = '########' }, ['p4 phone.damaged mobile']], // the column was too narrow in Excel
    // And nobody hears of "the same number twice"
    [p => { p[4]!.number = p[5]!.number = '1.00123E+11' }, ['p5 phone.damaged number', 'p6 phone.damaged number']],
    [p => { delete p[3]!.mobile }, ['p4 phone.missing mobile']],
    [p => { p[4]!.number = '0101' }, ['p1 number.twice number', 'p5 number.twice number']],
    [p => { p[4]!.number = '105' }, ['p5 number.zero number ?']],
    [p => { delete p[4]!.number }, ['p5 number.missing number']],
    [p => { p[5]!.email = 'lina@example,com' }, ['p6 email.broken email']],
    [p => { p[5]!.email = 'lina.example.com' }, ['p6 email.broken email']],
    [p => { p[5]!.email = 'lىna@example.com' }, ['p6 email.broken email']], // an Arabic letter in the middle
    [p => { p[5]!.email = 'lina@exmaple.com' }, ['p6 email.domain email']],
    [p => { p[5]!.email = p[0]!.email! }, ['p1 email.twice email ?', 'p6 email.twice email ?']],
    [p => { p[5]!.mobile = '0522000967'; p[0]!.mobile = '+966 52 200 0967' }, ['p1 mobile.twice mobile ?', 'p6 mobile.twice mobile ?']],
    [p => { delete p[6]!.photo }, ['p7 photo.missing photo']],
    [p => { delete p[6]!.titleAr }, ['p7 title.missing titleAr']],
    [p => { delete p[6]!.titleAr; delete p[6]!.titleEn }, ['p7 title.missing titleAr', 'p7 title.missing titleEn']],
    [p => { p.push({ ...p[1]!, id: 'p9' }) }, ['p2 person.twice nameAr', 'p9 person.twice nameAr']],
    // Two staff numbers, but one mobile and one address: the same person, said once
    [p => { p.push({ ...p[1]!, id: 'p9', number: '0140' }) }, ['p2 person.twice nameAr', 'p9 person.twice nameAr']],
    // Only the name is the same: a question
    [
      p => { const { nameAr, nameEn, titleAr, titleEn, photo } = p[1]!; p.push({ id: 'p9', nameAr, nameEn, titleAr, titleEn, photo }) },
      [
        'p2 person.twice nameAr ?', 'p9 number.missing number', 'p9 phone.missing mobile', 'p9 email.missing email',
        'p9 person.twice nameAr ?',
      ],
    ],
    // Two people with one name
    [p => { p.push({ ...p[1]!, id: 'p9', number: '0109', mobile: '+966 00 123 4599', email: 'huda2@example.com' }) }, []],
  ]
  for (const [change, want] of cases) assert.deepEqual(codes(find(change)), want, change.toString())
})

test('no false alarms', () => {
  const quiet: ((p: Person[]) => void)[] = [
    p => { p[0]!.mobile = '+44 20 7946 0958' },
    p => { p[0]!.phone = '011 234 5678' },
    p => { p[0]!.phone = '2214' },
    p => { p[0]!.phone = '920012345' },
    p => { p[0]!.phone = 'ask reception, 2214' },
    p => { p[0]!.email = 'private@another.example' }, p => { p[0]!.titleAr = 'مدير IT' },
    p => { for (const one of p.slice(0, 4)) delete one.titleEn }, // half of the office has no English title, so nobody forgot it
    p => { p[1]!.nameAr = p[0]!.nameAr!; p[1]!.nameEn = p[0]!.nameEn! }, // two people with the same name and different numbers
    p => { p[0]!.nameEn = 'José Muñoz' }, p => { p[0]!.number = 'EMP-7' }, p => { p[0]!.number = '5E12' },
  ]
  for (const change of quiet) assert.deepEqual(codes(find(change)), [], change.toString())
})

test('what is not printed is not checked', () => {
  assert.deepEqual(find(p => { delete p[0]!.nameAr; p[1]!.mobile = '1' }, { shown: ['nameEn', 'email'] }), [])
})

test('the same trouble everywhere is one remark, not thirty', () => {
  assert.deepEqual(codes(find(people => { for (const p of people) delete p.photo })), ['list photo.missing photo ?'])
  const [remark, ...rest] = find(people => { for (const p of people) p.mobile = p.mobile!.slice(0, -1) })
  assert.deepEqual([remark!.code, remark!.person, remark!.others!.length, rest], ['phone.short', undefined, 8, []])
  assert.deepEqual(sentence(remark!).label, { ar: 'أرقام ناقصة: 8', en: 'Numbers too short: 8' })
  assert.deepEqual(toFix([remark!]), [remark], 'one cause: one thing to fix, and nobody has to go through eight people')
})

test('an example number in a list of one’s own: a circle for one person, one line when most of the list has them', () => {
  const own = (change: (people: Person[]) => void) => find(
    people => { people.forEach((person, i) => { person.mobile = `050123450${i}` }); change(people) },
    { sample: false })
  assert.deepEqual(own(() => {}), [])
  const [one, ...rest] = own(p => { p[3]!.mobile = '+966 00 123 4503' })
  assert.deepEqual([codes([one!]), one!.country, rest], [['p4 phone.example mobile'], 'SA', []])
  assert.deepEqual(sentence(one!), {
    label: { ar: 'رقم للتجربة', en: 'Example number' },
    reason: { ar: 'هذا رقم للتجربة، ولا يصل إلى أحد.', en: 'This is an example number. Nobody can be reached on it.' },
    help: { ar: 'بعد \u200E+966 لا يبدأ أي رقم حقيقي بالصفر.', en: 'After +966 a real number never begins with 0.' },
    keep: { ar: 'الرقم صحيح كما هو', en: 'It is right as it is' },
  })
  assert.equal(toFix([one!]).length, 1)
  const list = find(() => {}, { sample: false }), [all] = list
  assert.deepEqual([codes(list), all!.others!.length, toFix(list)], [['list phone.example mobile ?'], 8, []])
  assert.deepEqual(sentence(all!).reason, {
    ar: 'أرقام الجوال في هذه القائمة للتجربة، ولا تصل إلى أحد.',
    en: 'The mobile numbers in this list are examples. Nobody can be reached on them.',
  })
  assert.deepEqual(
    codes(find(p => { p[3]!.mobile = '+966 00 123 456' }, { sample: false })),
    ['list phone.example mobile ?', 'p4 phone.short mobile'],
    'a digit too few is still said')
})

test('one mistake in most of the list is never silent: it comes first, and its words speak about all of them', () => {
  const all = (change: (person: Person) => void) => (people: Person[]) => people.forEach(change), nothing = { hasPicture: () => false }
  const cases: [Code, (people: Person[]) => void][] = [
    ['phone.damaged', all(p => { p.mobile = '9.66E+11' })],
    ['phone.damaged', all(p => { p.mobile = '########' })],
    ['phone.damaged', all(p => { p.number = '1E+07' })],
    ['phone.short', all(p => { p.mobile = p.mobile!.slice(0, -1) })],
    ['phone.long', all(p => { p.mobile += '1' })],
    ['phone.letter', all(p => { p.mobile = '05220O0967' })],
    ['name.lost', all(p => { p.nameAr = '???? ???????' })],
    ['name.ar.letters', all(p => { p.nameAr = p.nameEn! })],
    ['name.en.letters', all(p => { p.nameEn = p.nameAr! })],
    ['email.broken', all(p => { p.email = p.email!.replace('@', ' at ') })],
    ['person.twice', p => { p.push(...p.map(one => ({ ...one, id: `${one.id}b` }))) }],
    ['number.twice', all(p => { p.number = '7' })],
  ]
  for (const [code, change] of cases) {
    const people = office()
    change(people)
    const problems = checkPeople(people, { shown: [...FIELDS], sample: true }), found = toFix(problems)
    assert.deepEqual(found.map(({ code, person }) => [code, person]), [[code, undefined]], change.toString())
    assert.deepEqual([nextToFix(problems, people), nextToFix(problems, people, people.at(-1)!.id)], [found[0], found[0]])
    const { label, ...words } = sentence(found[0]!, people)
    assert.match(label.en, /[a-z]: \d+$/)
    assert.match(label.ar, /[ء-ي]: \d+$/)
    assert.doesNotMatch(
      label.ar,
      /^(ليس|ينقصه|فيه|اختصره|الرقم|الاسم|البريد) /,
      'the heading speaks about many: one digit missing, with 30 behind it, would say that number 30 is missing')
    assert.doesNotMatch(
      Object.values(words).map(({ en }) => en).join(' '),
      /\bthis (mobile|phone|number|name|e-mail)|\bit is right|the one that/i,
      code)
    assert.doesNotMatch(
      Object.values(words).map(({ ar }) => ar).join(' '),
      /(الرقم|الاسم|الجوال|البريد) هذا|هذا (الرقم|الاسم|البريد)|صحيح كما هو|منهما/,
      code)
  }
  const [photos, ...rest] = find(() => {}, nothing)
  assert.deepEqual(
    [photos!.code, photos!.person, rest, toFix([photos!])],
    ['photo.unknown', undefined, [], []],
    'photos that will come later are no mistake')
  assert.equal(sentence(photos!).reason.en, 'The list names photos that have not been added yet.')
})

test('a detail that more than five people do not have is one question that names some of them, and one answer settles it', () => {
  const people = Array.from(
    { length: 5 },
    (_, round) => office().map((person, i): Person => ({
      ...person,
      id: `p${round}${i}`,
      nameEn: `${person.nameEn} ${'BCDEF'[round]}`,
      nameAr: `${person.nameAr} ${'بتثجح'[round]}`,
      number: `0${round + 1}0${i}`,
      mobile: `+966 00 123 4${round}5${i}`,
      email: `${round}${i}@example.com`,
    }))).flat()
  const without = (count: number) =>
    people.map((person, i) => (i < count ? { ...person, email: undefined, photo: undefined } as Person : person))
  assert.equal(
    checkPeople(without(5), { shown: [...FIELDS], sample: true }).filter(({ person }) => person).length,
    10,
    'up to five: a circle for each')
  const problems = checkPeople(without(6), { shown: [...FIELDS], sample: true })
  assert.deepEqual(problems.map(({ code, person, sure, others }) => [code, person, sure, others!.length]), [
    ['email.missing', undefined, false, 6], ['photo.missing', undefined, false, 6],
  ])
  assert.deepEqual(toFix(problems), [])
  const { reason } = sentence(problems[0]!, people)
  assert.match(reason.en, /^6 people have no e-mail address, among them [A-Za-z' -]+, [A-Za-z' -]+, [A-Za-z' -]+\. Is that right\?$/)
  assert.match(reason.ar, /^6 موظفين بلا بريد إلكتروني، منهم .+ و.+ و.+\. هل هذا مقصود؟$/)
  assert.deepEqual(checkPeople(accept(without(6), problems[0]!), { shown: ['email'] }), [])
  assert.equal(
    sentence(checkPeople(people.map(({ number, ...person }) => person), { shown: ['number'] })[0]!, people).reason.en,
    'Nobody in the list has a staff number.')
})

test('a list in one language is no mistake thirty times over: one remark says what follows from it, and the pages follow', () => {
  const people = office().map(({ nameEn, titleEn, ...person }) => person)
  const problems = checkPeople(people, { shown: [...FIELDS], sample: true })
  assert.deepEqual(codes(problems), ['list name.en.missing nameEn ?'])
  assert.match(sentence(problems[0]!, people).reason.en, /Arabic names only, so everything is made in Arabic/)
  assert.equal(languageOf(people), 'ar')
  assert.equal(languageOf(office()), 'both')
})

test('one number for a whole branch is one question, not eight', () => {
  const people = Array.from(
    { length: 40 },
    (_, i): Person => ({
      id: `p${i}`,
      nameEn: `Huda ${String.fromCharCode(65 + (i % 26))}${String.fromCharCode(65 + Math.floor(i / 26))}`,
      mobile: i < 8 ? '0522000967' : `05220008${10 + i}`,
    }))
  const [names, shared, ...rest] = checkPeople(people, { shown: ['nameEn', 'mobile'] })
  assert.deepEqual([names!.code, rest], ['name.ar.missing', []])
  assert.deepEqual(shared, {
    code: 'mobile.twice',
    field: 'mobile',
    sure: false,
    value: '0522000967',
    others: people.slice(0, 8).map(person => person.id),
  })
  assert.equal(sentence(shared!, people).reason.en, '8 people have the same mobile number. Is that right?')
  const three = checkPeople(people.slice(5), { shown: ['nameEn', 'mobile'] }).filter(({ person }) => person)
  assert.deepEqual(codes(three), ['p5 mobile.twice mobile ?', 'p6 mobile.twice mobile ?', 'p7 mobile.twice mobile ?'])
  assert.equal(
    sentence(three[0]!, people).reason.en,
    'Huda GA, Huda HA have the same mobile number. Is that right?',
    'a few people are named')
})

test('a wrong column with thousands of equal names does not stop the page', () => {
  const listOf = (sign: (i: number) => string) => Array.from({ length: 10_000 }, (_, i): Person => (
    { id: `p${i}`, nameEn: 'Sales ' + sign(i), mobile: '05012' + sign(i).padStart(5, '0'), email: `sales${sign(i)}@example.com` }))
  const check = (people: Person[]) => {
    const start = performance.now(), found = checkPeople(people, { shown: ['nameEn', 'mobile', 'email'] })
    return { found: found.map(({ code, others }) => [code, others!.length]), ms: performance.now() - start }
  }
  const different = listOf(String), equal = listOf(() => '7')
  check(different) // the first time is always slow
  const usual = check(different), wrong = check(equal)
  assert.deepEqual(usual.found, [['name.ar.missing', 10_000]])
  assert.deepEqual(wrong.found, [['name.ar.missing', 10_000], ['mobile.twice', 10_000], ['email.twice', 10_000]])
  assert.ok(wrong.ms < 5 * usual.ms, `${Math.round(wrong.ms)} ms, and ${Math.round(usual.ms)} ms for different names`)
})

test('a certain correction is offered, but never made', () => {
  const fix = (change: (people: Person[]) => void) => {
    const people = office()
    change(people)
    const before = structuredClone(people), [problem] = checkPeople(people, { shown: [...FIELDS], sample: true })
    assert.deepEqual(people, before)
    return problem!.fix
  }
  assert.equal(fix(p => { p[5]!.email = 'lina @example,com' }), 'lina@example.com')
  assert.equal(fix(p => { p[4]!.number = '105' }), '0105')
  assert.equal(fix(p => { p[5]!.email = 'lina@exmaple.com' }), 'lina@example.com')
  assert.equal(fix(p => { p[3]!.mobile = '05220O0967' }), '0522000967')
  assert.equal(fix(p => { p[2]!.nameEn = 'AL-HADDAD, KHALID' }), 'Khalid Al-Haddad')
})

test('a program wrote all English names in capitals: one question for all of them', () => {
  const people = office().map(person => ({ ...person, nameEn: person.nameEn!.toUpperCase() }))
  const [remark, ...rest] = checkPeople(people, { shown: [...FIELDS], sample: true })
  assert.deepEqual([remark!.code, remark!.person, remark!.others!.length, rest], ['name.en.form', undefined, 8, []])
  assert.equal(sentence(remark!, people).reason.en, 'These English names are all in capital letters.')
  assert.equal(sentence(remark!, people).take!.en, 'Write them all like Huda Al-Warraq')
})

test('a photo that the list names but nobody added', () => {
  assert.deepEqual(codes(find(() => {}, { hasPicture: (name: string) => name !== 'p3.jpg' })), ['p3 photo.unknown photo'])
})

// ---- what only the finished page shows

test('the finished card shows a name that is too long and a photo that is too small', () => {
  const design = card([
    text('n', 5, 5, 30, 6, [{ field: 'nameEn' }], { size: 4 }),
    text('t', 5, 15, 30, 6, [{ field: 'titleEn' }], { size: 4 }),
    { id: 'photo', kind: 'picture', from: 'photo', box: { x: 5, y: 25, w: 22, h: 27 } },
  ])
  const look = (who: object, picture = { w: 600, h: 800 }) =>
    codes(checkPage(layout(design, who, { ...paper, picture: () => picture }), 'p1'))
  assert.deepEqual(look({ nameEn: 'Huda Al-Harbi', photo: 'x' }), [])
  assert.deepEqual(look({ nameEn: 'Abdulrahman Abdulaziz Al-Mubarak-Harrington', titleEn: 'x'.repeat(60) }), [
    'p1 name.long nameEn', 'p1 text.long titleEn',
  ])
  assert.deepEqual(look({ photo: 'x' }, { w: 120, h: 160 }), ['p1 photo.small photo'])
  assert.deepEqual(look({ photo: 'x' }, { w: 160, h: 200 }), [], '150 dots per inch are enough for a face')
})

test('the finished pages are looked at together with the list, and everything is said once', () => {
  const front = card([
    text('n', 5, 5, 30, 6, [{ field: 'nameEn' }], { size: 4 }),
    { id: 'logo', kind: 'picture', from: 'logo', box: { x: 40, y: 5, w: 30, h: 10 } },
  ])
  const pages = (person: Person) => [front, { ...front, id: 'second' }].map(design => layout(
    design,
    detailsOf(person, { logo: 'x' }),
    { ...paper, picture: () => ({ w: 90, h: 30 }) }))
  const long = (p: Person[]) => { p[2]!.nameEn = 'Abdulrahman Abdulaziz Al-Mubarak-Harrington' }
  assert.deepEqual(codes(find(long, { pages })), ['list logo.small logo', 'p3 name.long nameEn'])
  assert.deepEqual(
    codes(find(p => { long(p); p[2]!.smaller = true }, { pages })),
    ['list logo.small logo'],
    '"Smaller letters" was chosen for this person')
})

/**
 * A card with room for one line of a name. In these tests every letter is half as wide as it is high, so 26 English letters are
 * easy to read there.
 */
const nameCard = card([
  text('nameAr', 5, 5, 34, 5, [{ field: 'nameAr' }], { size: 4, min: 0.35 }),
  text('nameEn', 5, 12, 34, 5, [{ field: 'nameEn' }], { size: 4, min: 0.35 }),
])
const named = (count: number, more: Partial<Person> = {}): Person[] => Array.from(
  { length: 20 },
  (_, i) => ({
    id: `p${i}`,
    nameAr: `هدى الوراق ${i}`,
    nameEn: `Huda Al-Warraq ${i}`,
    ...(i < count && { nameAr: `عبد المجيد بن عبد العزيز آل زهراني ${i}`, nameEn: `Abdulmajeed bin Abdulaziz Al-Zahrani ${i}`, ...more }),
  }))
const long = (people: Person[]) => checkPeople(people, {
  shown: ['nameAr', 'nameEn'],
  pages: person => [layout(forPerson(nameCard, person), detailsFor(person, nameCard, {}), paper)],
})
test('a name that only gets a little smaller is no mistake; one in letters that are hard to read is one remark for both languages', () => {
  const usual = named(1, { nameAr: 'عبد الرحمن الشرباتي', nameEn: 'Abdulrahman Al-Sharabati' })
  assert.ok(layout(
    nameCard,
    detailsOf(usual[0]!, {}),
    paper).items.every(item => item.kind === 'text' && item.lines.length === 1 && item.fit === 'smaller'))
  assert.deepEqual(long(usual), [])
  assert.deepEqual(codes(long(named(1))), ['p0 name.long nameAr'])
  const roomy = card([text('nameEn', 5, 5, 34, 9, [{ field: 'nameEn' }], { size: 4 })])
  const page = layout(roomy, detailsOf(named(1)[0]!, {}), paper)
  const [name] = textsOf(page)
  assert.ok(name!.lines.length === 2 && name!.size >= 2.6)
  assert.deepEqual(checkPage(page), [], 'two lines are fine')
})

test('when somebody has settled how a long name is shown, it is not said again', () => {
  const people = named(1)
  const [remark] = long(people)
  const change = (more: Partial<Person>) => codes(long([{ ...people[0]!, ...more }, ...people.slice(1)]))
  assert.equal(sentence(remark!).keep!.en, 'Leave it in small letters')
  assert.deepEqual(long(accept(people, remark!)), [], 'small letters, in both languages')
  assert.deepEqual(change({ smaller: true }), [], 'one line in smaller letters, chosen for this person')
  assert.deepEqual(change({ short: { nameAr: 'عبد المجيد الزهراني', nameEn: 'Abdulmajeed Al-Zahrani' } }), [], 'a shorter name')
  assert.deepEqual(
    change({ short: { nameAr: 'عبد المجيد الزهراني' } }),
    ['p0 name.long nameEn'],
    'the English name is still as long as before')
  assert.deepEqual(
    change({ short: { nameAr: 'عبد المجيد الزهراني', nameEn: 'Abdulmajeed bin Abdulaziz Al-Zahrani' } }),
    ['p0 name.long nameEn'],
    'a shorter form that is still too long')
  assert.deepEqual(
    codes(long(accept(people, remark!).map(person => (person.id === 'p0' ? { ...person, nameEn: person.nameEn + ' Al-Harbi' } : person)))),
    ['p0 name.long nameAr'],
    'another name is another question')
  assert.deepEqual(
    change({ smaller: true, nameEn: 'Abdulmajeedbinabdulazizbinabdulrahmanalzahrani' }),
    ['p0 text.long nameEn'],
    'a name that leaves its place is said in any case')
})

test('many long names are one question for all of them, and one answer settles it', () => {
  assert.equal(long(named(5)).length, 5)
  const people = named(6), [all, ...rest] = long(people), said = sentence(all!, people)
  assert.deepEqual([all!.code, all!.person, all!.others!.length, rest, toFix([all!])], ['name.long', undefined, 6, [], []])
  assert.deepEqual(
    [said.reason.en, said.reason.ar, said.keep!.en],
    ['6 names are too long for the card.', '6 أسماء أطول من مكانها على البطاقة.', 'Leave them as they are'])
  assert.match(sentence({ ...all!, others: Array(12).fill('p0') }, people).reason.ar, /^12 اسمًا أطول من مكانه على البطاقة\.$/)
  assert.deepEqual(long(accept(people, all!)), [])
})

test('a photo that is too small: its own size as the computer shows it, and a size in round numbers that is really enough', () => {
  const frame = card([{ id: 'photo', kind: 'picture', from: 'photo', box: { x: 5, y: 5, w: 25.4, h: 30 } }])
  const small = (w: number, h: number, zoom = 1) => checkPage(layout(
    frame,
    detailsOf({ id: 'p1', photo: 'p1.jpg' }, {}),
    { ...paper, picture: () => ({ w, h, zoom }) }))
  const [remark] = small(118, 148)
  assert.deepEqual([remark!.code, remark!.pixels], ['photo.small', { has: [118, 148], needs: [150, 180] }])
  assert.equal(sentence(remark!).help!.en, 'It has 118 × 148 pixels. This card needs at least 150 × 180.')
  assert.equal(
    sentence(remark!).help!.ar,
    'مقاسها \u2066118\u00A0×\u00A0148\u2069 بكسل، وهذه البطاقة تحتاج إلى \u2066150\u00A0×\u00A0180\u2069 على الأقل.')
  assert.deepEqual([small(150, 180), small(150, 2000), small(2000, 180)], [[], [], []], 'whatever its shape')
  assert.deepEqual(small(150, 180, 1.5)[0]!.pixels, { has: [150, 180], needs: [230, 270] }, 'closer to the face, fewer pixels are left')
  assert.deepEqual(small(230, 270, 1.5), [])
})

test('parts that lie on top of each other: a mail cannot show them', () => {
  const signature = (y: number) =>
    layout(mail(text('name', 0, 0, 100, 20, ['Huda']), text('title', 50, y, 100, 20, ['Accountant'])), {}, paper)
  assert.deepEqual(checkPage(signature(10)), [{ code: 'parts.overlap', field: 'signature', sure: true, parts: ['name', 'title'] }])
  assert.deepEqual(checkPage(signature(20)), [])
  // Like the sails of a windmill: nothing overlaps, and still no straight line parts them into rows or columns
  const sails = [[0, 0, 60, 30], [60, 0, 30, 60], [30, 60, 60, 30], [0, 30, 30, 60]].map(([x, y, w, h], i) =>
    ({ id: `sail${i}`, kind: 'shape', fill: '#1c50a8', stretch: true, box: { x, y, w, h } }) as Layer)
  assert.deepEqual(checkPage(layout(mail(...sails), {}, paper)).map(({ code }) => code), ['parts.overlap'])
  assert.deepEqual(checkPage(layout(mail(...sails.slice(0, 3)), {}, paper)), [])
})

test('a signature that Gmail would refuse', () => {
  const flaps = (count: number) =>
    layout(
      mail(...Array.from(
        { length: count },
        (_, i) => ({
          id: `f${i}`,
          kind: 'shape' as const,
          fill: '#112233' as const,
          box: { x: (i % 10) * 20, y: Math.floor(i / 10) * 20, w: 10, h: 10 },
        }))),
      {},
      paper)
  const long = (sure: boolean) => ({ code: 'signature.long', field: 'signature', sure, person: 'p1' })
  assert.deepEqual(
    [10, 45, 60].map(count => checkPage(flaps(count), 'p1')),
    [[], [long(false)], [long(true)]],
    'close to the limit is only a warning')
  const everybody = find(() => {}, { pages: (person: Person) => [flaps(person.id === 'p2' ? 45 : 60)] })
  assert.deepEqual(everybody.map(({ sure, person, others }) => [sure, person, others!.length]), [
    [true, undefined, 7], [false, undefined, 1],
  ])
  assert.deepEqual(countOf(everybody), { fix: 0, ask: 0 }, 'it is said beside the look, and no person can repair it')
  assert.deepEqual(sentence(everybody[1]!).reason, { ar: 'قريب من حد Gmail وهو 10,000 حرف.', en: 'Close to the limit of Gmail (10,000).' })
})

test('a logo that touches the number after it was made larger is one remark for all, and the circle finds the place', () => {
  const look = dressed(pageOf('card', 'weave', 'front'), { changes: { logo: { scale: 2 } } })
  const kit = { ...paper, picture: () => ({ w: 1280, h: 800 }) }
  const pages = (person: Person) => [layout(look, detailsOf({ ...person, photo: '' }, { ...SAMPLE_OFFICE, logo: 'l' }), kit)]
  const [problem, ...rest] = find(() => {}, { pages })
  assert.deepEqual(
    [problem!.code, problem!.parts, problem!.others!.length, problem!.sure, rest],
    ['parts.touch', ['number', 'logo'], 8, false, []])
  assert.equal(sentence(problem!).reason.en, 'Staff number touches logo.')
  assert.equal(sentence(problem!).reason.ar, 'تلامس بين «الرقم الوظيفي» و«الشعار».')
  assert.match(sentence(problem!).help!.ar, /8 موظفين/)
  assert.equal(circleOn(pages(office()[0]!)[0]!, problem!), 'number')
})

test('a logo that is a photo is one question about the logo', () => {
  assert.deepEqual(checkLogo({}), [])
  const own = { width: 1, height: 1, data: new Uint8ClampedArray(4) }
  assert.deepEqual(checkLogo({ logo: { ground: 'clear', pale: false, colours: [], own } }), [])
  assert.deepEqual(checkLogo({ logo: { ground: 'busy', pale: false, colours: [], own } }), [{
    code: 'logo.busy', field: 'logo', sure: false,
  }])
})

// ---- working through the remarks

const sample = (people = SAMPLE_PEOPLE, look = 'weave') => checkPeople(people, {
  shown: [...FIELDS],
  home: 'SA',
  sample: true,
  hasPicture: () => true,
  pages: person => designsOf(
    { ...START, signature: { ...START.signature, look }, card: { ...START.card, look } },
    SAMPLE_OFFICE,
    people,
    '2026-12-24')
    .map(design => layout(forPerson(design, person), detailsFor(person, design, SAMPLE_OFFICE), {
      ...usual,
      picture: name => (name.includes('Ramesh') ? { w: 118, h: 148 } : { w: 900, h: 1200 }),
    })),
})
test('the sample office has exactly the mistakes that its story tells, and the arrow leads from one to the next', () => {
  const problems = sample(), left = toFix(problems)
  assert.deepEqual(codes(problems).filter(code => !code.includes('?')).sort(), [
    'p12 phone.short mobile', 'p18 number.twice number', 'p19 number.twice number', 'p25 photo.small photo',
    'p29 name.long nameAr', 'p7 photo.missing photo', 'p9 name.ar.missing nameAr',
  ])
  assert.equal(left.length, 6, 'two people with one number are one thing to do')
  const visited: string[] = []
  for (let at: string | undefined, i = 0; i < 7; i++) { at = nextToFix(problems, SAMPLE_PEOPLE, at)!.person; visited.push(at!) }
  assert.deepEqual(visited, ['p7', 'p9', 'p12', 'p18', 'p25', 'p29', 'p7'], 'after the last one it begins again at the top')
  assert.equal(nextToFix([], SAMPLE_PEOPLE), undefined)
  assert.deepEqual(
    ['weave', 'axis', 'letter']
      .map(look => toFix(sample(SAMPLE_PEOPLE, look)).map(({ code, person }) => `${person} ${code}`))
      .map(all => [all.length, all.includes('p29 name.long')]),
    [[6, true], [6, true], [5, false]],
    'the card with the most room for a name holds the longest one')
})

test('the sample: 30 invented people whom nobody can call or write to, and nothing is left to say after the six corrections', () => {
  for (const { mobile, email, nameEn } of SAMPLE_PEOPLE) assert.ok(/^\+966 00 /.test(mobile!) && /@example\.com$/.test(email!), nameEn)
  assert.ok(/^\+966 00 /.test(SAMPLE_OFFICE.officePhone!) && /example\.com$/.test(SAMPLE_OFFICE.web!) && SAMPLE_PEOPLE.length === 30)
  const right: Record<string, Partial<Person>> = {
    p7: { photo: '0107.jpg' },
    p9: { nameAr: 'شفيق موندال', titleAr: 'قصّاص أقمشة' },
    p12: { mobile: '+966 00 123 4512' },
    p19: { number: nextNumber(SAMPLE_PEOPLE) },
    p25: { photo: '0125 new.jpg' },
    p29: { short: { nameAr: 'المهندس عبدالرحمن الشرباتي', nameEn: 'Eng. Abdulrahman Al-Sharabati' } },
  }
  const people = SAMPLE_PEOPLE.map(person => ({ ...person, ...right[person.id] }))
  assert.deepEqual(codes(sample(people)), [])
  for (const field of ['number', 'mobile', 'email', 'nameAr', 'nameEn'] as const) {
    assert.equal(new Set(people.map(person => person[field])).size, 30, field)
  }
})

test('"It is right as it is" holds for this value and for no other, and for both people of a pair', () => {
  const first = sample(), of = (code: Code) => first.find(problem => problem.code === code)!
  let people = accept(accept(SAMPLE_PEOPLE, of('phone.short')), of('number.twice'))
  assert.deepEqual(codes(sample(people)).filter(code => /phone|number/.test(code)), [])
  people = people.map(person => (person.id === 'p12' ? { ...person, mobile: '+966 00 123 45' } : person))
  assert.deepEqual(
    codes(sample(people)).filter(code => /phone|number/.test(code)),
    ['p12 phone.short mobile'],
    'another short number is another question')
  assert.ok(!SAMPLE_PEOPLE.some(person => person.right), 'the list itself was not touched')
})

test('what was called right stays right: for most of the list, for two numbers of one person, for a pair', () => {
  const small = (people: Person[]) => checkPeople(people, {
    shown: ['photo'],
    pages: person => [layout(
      card([{ id: 'photo', kind: 'picture', from: 'photo', box: { x: 5, y: 5, w: 22, h: 27 } }]),
      detailsOf(person, {}),
      { ...paper, picture: () => ({ w: 90, h: 120 }) })],
  })
  const photos = SAMPLE_PEOPLE.map(person => ({ ...person, photo: `${person.id}.jpg` })), [all, ...rest] = small(photos)
  assert.deepEqual([all!.code, all!.others!.length, rest], ['photo.small', 30, []])
  assert.deepEqual(small(accept(photos, all!)), [], 'printed like this, all 30 of them')
  const lines = (people: Person[]) => checkPeople(people, { shown: ['mobile', 'phone'], home: 'SA' })
  const left = (people: Person[]) => lines(people).reduce((now, problem) => accept(now, problem), people)
  const two = [{ id: 'p1', nameAr: 'هدى', mobile: '+966 00 123 45', phone: '+966 00 123 4' }]
  assert.deepEqual(codes(lines(two)), ['p1 phone.short mobile', 'p1 phone.short phone'])
  assert.deepEqual(lines(left(two)), [])
  const pair = [{ id: 'p1', nameAr: 'هدى', mobile: '0522000967' }, { id: 'p2', nameAr: 'خالد', mobile: '+966 52 200 0967' }]
  assert.deepEqual(codes(lines(pair)), ['p1 mobile.twice mobile ?', 'p2 mobile.twice mobile ?'])
  assert.deepEqual(lines(accept(pair, lines(pair)[0]!)), [], 'one answer for both')
})

test('an ending of an e-mail address that was called right once is right for everybody', () => {
  const people = office()
  for (const i of [5, 6]) people[i]!.email = `${i}@exmaple.com`
  people.push(...office().map((person, i) => ({
    ...person,
    id: `q${i}`,
    nameAr: `${person.nameAr} ب`,
    nameEn: `${person.nameEn} B`,
    number: `020${i}`,
    mobile: `+966 00 123 460${i}`,
    email: `b${i}@example.com`,
  })))
  const stray = (list: Person[]) => checkPeople(list, { shown: ['email'] }).filter(({ code }) => code === 'email.domain')
  assert.equal(stray(people).length, 2)
  assert.deepEqual(stray(accept(people, stray(people)[0]!)), [])
})

test('the circle goes around the part that shows the mistake', () => {
  const page = (kind: 'signature' | 'card', person: Person) => {
    const design = designsOf(START, SAMPLE_OFFICE, SAMPLE_PEOPLE, '2026-12-24').find(look => look.kind === kind)!
    return layout(design, detailsOf(person, SAMPLE_OFFICE), paper)
  }
  const about = (code: Code) => sample().find(problem => problem.code === code)!
  const person = (id: string) => SAMPLE_PEOPLE.find(one => one.id === id)!
  assert.equal(circleOn(page('signature', person('p12')), about('phone.short')), 'mobile')
  assert.equal(circleOn(page('card', person('p18')), about('number.twice')), 'number')
  assert.equal(circleOn(page('card', person('p29')), about('name.long')), 'nameAr')
  assert.equal(circleOn(page('card', person('p7')), about('photo.missing')), 'band', 'without a photo the woven name stands in its place')
  assert.equal(circleOn(page('card', person('p9')), about('name.ar.missing')), undefined, 'a name that is missing has no place')
  assert.equal(circleOn(page('signature', person('p18')), about('number.twice')), undefined, 'the signature shows no staff number')
})

// ---- the words

const ALL: Code[] = [
  'name.ar.missing', 'name.en.missing', 'name.ar.letters', 'name.en.letters', 'name.en.form', 'name.lost', 'name.long',
  'person.twice', 'number.missing', 'number.twice', 'number.zero', 'phone.missing', 'phone.short', 'phone.long', 'phone.letter',
  'phone.damaged', 'phone.example', 'mobile.twice', 'email.missing', 'email.broken', 'email.twice', 'email.domain',
  'title.missing', 'photo.missing', 'photo.unknown', 'photo.small', 'text.long', 'words.long', 'logo.small', 'logo.busy',
  'code.small', 'parts.touch', 'parts.overlap', 'signature.long',
]
test('every remark is a full sentence in both languages', () => {
  const people: Person[] = [
    { id: 'p1', nameAr: 'هدى الوراق', nameEn: 'Huda Al-Warraq' },
    { id: 'p2', nameAr: 'خالد الحداد', nameEn: 'Khalid Al-Haddad' },
  ]
  for (const code of ALL) for (const count of [1, 2, 3, 11]) {
    const said = sentence(
      {
        code,
        person: 'p1',
        field: 'nameAr',
        sure: true,
        count,
        others: ['p2'],
        value: 'huda@exmaple.com',
        fix: 'huda@example.com',
        parts: ['logo', 'number'],
        digits: [8, 9],
        country: 'SA',
        pixels: { has: [90, 120], needs: [250, 300] },
      },
      people)
    for (const [part, both] of Object.entries(said)) {
      assert.match(both.ar, /[\u0600-\u06FF]/, `${code} ${part}`)
      assert.doesNotMatch(JSON.stringify(both), /undefined|null|NaN|#/, `${code} ${part}`)
      if (part === 'reason') {
        assert.match(both.en.replaceAll('هدى الوراق', '').replaceAll('خالد الحداد', ''), /^[^\u0600-\u06FF]*[.?]$/, code)
      }
      if (part === 'label') assert.ok(both.en.length < 26 && both.ar.length < 26, `${code}: the label must fit beside the circle`)
    }
  }
  const label = (code: Code, count: number, field: Field = 'mobile') => sentence({ code, person: 'p1', field, sure: true, count }).label
  assert.deepEqual([1, 2, 3, 11].map(n => label('phone.short', n).ar), [
    'الجوال ناقص خانة', 'الجوال ناقص خانتين', 'الجوال ناقص 3 خانات', 'الجوال ناقص 11 خانة',
  ])
  assert.deepEqual([1, 2].map(n => label('phone.short', n).en), ['One digit short', '2 digits short'])
  assert.deepEqual([1, 2].map(n => label('phone.long', n).ar), ['في الجوال خانة زائدة', 'في الجوال خانتان زائدتان'])
  assert.deepEqual(
    [label('phone.short', 1, 'phone').ar, label('phone.letter', 1, 'phone').ar],
    ['الهاتف ناقص خانة', 'في الهاتف حرف'],
    'the row shows two numbers, so the note says which one it means')
  const same = (...others: string[]) =>
    sentence({ code: 'number.twice', person: 'p1', field: 'number', value: '0101', sure: true, others }).reason
  assert.deepEqual([same('p2').en, same('p2', 'p3').en], ['Two people have the staff number 0101.', '3 people have the staff number 0101.'])
  assert.equal(same('p2').ar, 'الرقم الوظيفي 0101 عند موظفين اثنين.')
  assert.equal(Object.keys(FIELD_NAMES).length, FIELDS.length + 6, 'the logo and the five kinds of pages')
  for (const trouble of Object.values(TROUBLE)) assert.match(JSON.stringify(trouble('list.xls')), /list\.xls/)
  assert.equal(Object.keys(TROUBLE).length, 11)
})

test('a remark says what is wrong here and not something near it', () => {
  const reason = (code: Code, field: Field, more: Partial<Problem> = {}) =>
    Object.values(sentence({ code, field, person: 'p1', sure: true, ...more }).reason).join(' / ')
  assert.deepEqual(
    (['capitals', 'small', 'comma'] as const).map(why => reason('name.en.form', 'nameEn', { why })),
    [
      'الاسم الإنجليزي مكتوب كله بأحرف كبيرة. / The English name is all in capital letters.',
      'الاسم الإنجليزي مكتوب كله بأحرف صغيرة. / The English name is all in small letters.',
      'اسم العائلة مكتوب قبل الاسم الأول. / The family name stands before the first name.',
    ])
  assert.deepEqual(
    (['capitals', 'small', 'comma'] as const).map(why => sentence({ code: 'name.en.form', field: 'nameEn', sure: false, why }).label),
    [
      { ar: 'الإنجليزي بأحرف كبيرة', en: 'All in capitals' },
      { ar: 'الإنجليزي بأحرف صغيرة', en: 'All in small letters' },
      { ar: 'الإنجليزي يبدأ بالعائلة', en: 'Family name first' },
    ])
  assert.deepEqual(
    (['at', 'space', undefined] as const).map(why => reason('email.broken', 'email', { ...(why && { why }) })),
    [
      'لا توجد علامة @ في هذا البريد. / There is no @ in this e-mail address.',
      'في هذا البريد مسافة زائدة. / There is a space in this e-mail address.',
      'عنوان البريد هذا غير مكتمل. / This is not a complete e-mail address.',
    ])
  assert.deepEqual(
    (['titleAr', 'titleEn'] as const).map(field => reason('title.missing', field)),
    [
      'المسمى العربي ناقص. / The Arabic job title is missing.',
      'المسمى الإنجليزي ناقص. / The English job title is missing.',
    ])
  const help = (code: Code, field: Field, country: Problem['country'], digits: [number, number]) =>
    sentence({ code, field, country, digits, person: 'p1', sure: true, count: 1 }).help
  assert.deepEqual(help('phone.short', 'phone', 'SA', [8, 9]), {
    ar: 'بعد \u200E+966 تأتي 9 خانات، وهنا 8 فقط.', en: 'A Saudi phone number has 9 digits after +966. This one has 8.',
  })
  assert.deepEqual(help('phone.long', 'mobile', 'KW', [9, 8]), {
    ar: 'بعد \u200E+965 تأتي 8 خانات، وهنا 9.', en: 'A mobile number has 8 digits after +965. This one has 9.',
  })
})

test('a remark about many says what they do not have, or what is wrong with all of them', () => {
  const people = Array.from({ length: 30 }, (_, i): Person => ({ id: `p${i}`, nameAr: 'هدى الوراق', nameEn: 'Huda Al-Warraq' }))
  const about = (n: number, code: Code, field: Field, more: Partial<Problem> = {}) =>
    sentence({ code, field, sure: false, others: people.slice(0, n).map(({ id }) => id), ...more }, people).reason
  const names = 'Huda Al-Warraq, Huda Al-Warraq, Huda Al-Warraq', namesAr = 'هدى الوراق وهدى الوراق وهدى الوراق'
  for (const [code, field, en, ar] of [
    ['number.missing', 'number', 'staff number', 'رقم وظيفي'],
    ['phone.missing', 'mobile', 'mobile number', 'رقم جوال'],
    ['email.missing', 'email', 'e-mail address', 'بريد إلكتروني'],
    ['photo.missing', 'photo', 'photo', 'صورة'],
    ['title.missing', 'titleAr', 'job title in Arabic', 'مسمى وظيفي بالعربية'],
    ['title.missing', 'titleEn', 'job title in English', 'مسمى وظيفي بالإنجليزية'],
  ] as const) {
    assert.deepEqual(about(7, code, field), {
      ar: `7 موظفين بلا ${ar}، منهم ${namesAr}. هل هذا مقصود؟`,
      en: `7 people have no ${en}, among them ${names}. Is that right?`,
    })
  }
  assert.deepEqual(
    about(30, 'email.missing', 'email'),
    { ar: 'لا أحد في القائمة لديه بريد إلكتروني.', en: 'Nobody in the list has an e-mail address.' })
  assert.deepEqual(about(27, 'name.en.missing', 'nameEn'), {
    ar: 'معظم الأسماء في قائمتك بالعربية فقط، لذلك كل شيء بالعربية.',
    en: 'Most names in your list are in Arabic only, so everything is made in Arabic.',
  })
  assert.deepEqual((['capitals', 'small', 'comma'] as const).map(why => about(12, 'name.en.form', 'nameEn', { why }).en), [
    'These English names are all in capital letters.',
    'These English names are all in small letters.',
    'In these names the family name stands first.',
  ])
})

test('every other text of the tool is there in both languages, and Arabic numbers are said the way people say them', () => {
  const files = (Object.keys(FILE_NAMES.ar) as (keyof typeof FILE_NAMES.ar)[]).map(key => ({
    ar: FILE_NAMES.ar[key],
    en: FILE_NAMES.en[key],
  }))
  for (const both of [
    ...Object.values(EVERYONE),
    ...Object.values(LEFT_OUT),
    ADJUSTED,
    INCLUDE_HIDDEN,
    MOON,
    noName('X'),
    ...files,
    ...PROGRAMS.flatMap(({ steps, note }) => [...steps, ...(note ? [note] : [])]),
    ...[1, 2, 7, 45, 100].flatMap(n => [colleagues(n), namesFound(n), inDays(n), tidied(n), hiddenRows(n), mendedIn(n)]),
  ]) {
    assert.match(both.ar, /[\u0600-\u06FF]/, both.en)
    assert.match(both.en, /^[^\u0600-\u06FF]+$/, both.en)
    assert.doesNotMatch(both.ar + both.en, /undefined|null|NaN|#/, both.en)
  }
  for (const { ar, en } of files) assert.deepEqual([fileName(ar), fileName(en)], [ar, en], 'a name for a file that every system accepts')
  assert.deepEqual([1, 2, 3, 11, 99, 100, 102, 103, 111, 200].map(n => colleagues(n).ar), [
    'موظف واحد', 'موظفان', '3 موظفين', '11 موظفًا', '99 موظفًا', '100 موظف', '102 موظف', '103 موظفين', '111 موظفًا', '200 موظف',
  ])
  assert.deepEqual(
    [2, 10, 46, 103, 200].map(n => inDays(n).ar),
    ['بعد يومين', 'بعد 10 أيام', 'بعد 46 يومًا', 'بعد 103 أيام', 'بعد 200 يوم'],
  )
})

test('the staff page calls the greeting by its day, and promises only what it holds', () => {
  assert.deepEqual(promised(true, 'ramadan'), {
    ar: 'وستجد توقيع بريدك وتهنئة رمضان باسمك.',
    en: 'Then copy your e-mail signature and save your Ramadan greeting.',
  })
  assert.deepEqual(
    promised(true),
    { ar: 'وستجد توقيع بريدك.', en: 'Then copy your e-mail signature.' },
    'after the last day the greeting is gone')
  assert.deepEqual(promised(false, 'fitr'), { ar: 'وستجد تهنئة عيد الفطر باسمك.', en: 'Then save your Eid al-Fitr greeting.' })
  assert.deepEqual(yourGreeting('national'), { ar: 'تهنئة اليوم الوطني باسمك', en: 'Your National Day greeting' })
  assert.deepEqual([namesFound(0), namesFound(1), namesFound(2)].map(({ en }) => en), ['No name found', '1 name found', '2 names found'])
  assert.equal(namesFound(0).ar, 'لا نتائج')
})

test('the names of menus are marked in the steps for each mail program, and nothing else is', () => {
  const menus = (text: string) => [...text.matchAll(/<b>([^<>]+)<\/b>/g)].map(([, menu]) => menu)
  for (const { id, steps, note } of PROGRAMS) for (const lang of ['ar', 'en'] as const) {
    const texts = [...steps, ...(note ? [note] : [])].map(step => step[lang])
    assert.equal(texts.flatMap(menus).length > 0, id !== 'phone', `${id}, ${lang}`)
    for (const text of texts) assert.doesNotMatch(text.replace(/<\/?b>/g, ''), /[<>]/, text)
    for (const text of texts) assert.equal(text.split('<b>').length - 1, menus(text).length, `every mark is closed: ${text}`)
  }
  assert.deepEqual(PROGRAMS[0]!.steps.flatMap(({ ar }) => menus(ar)), ['إعدادات', 'الحسابات', 'تواقيع', 'حفظ'])
})

test('"Copy a question for Khalid": ready to paste, in both languages, and only when that person knows the answer', () => {
  const khalid = SAMPLE_PEOPLE.find(({ nameEn }) => nameEn?.startsWith('Khalid'))!
  const ask = (code: Code, field: Problem['field'], more = {}) => question({ code, field, person: khalid.id, sure: true, ...more }, khalid)
  const short = ask('phone.short', 'mobile', { count: 1 })!
  assert.equal(
    short.en,
    'Hello Khalid, which mobile number should be in your e-mail signature? The one we have is one digit short. Thank you.')
  assert.equal(short.ar, 'مرحبًا خالد، نرجو إرسال رقم الجوال المطلوب في توقيع بريدك، فالرقم المسجل عندنا تنقصه خانة. شكرًا لك.')
  for (const [code, field, en, ar] of [
    ['photo.missing', 'photo', /send me a photo of yourself/, /صورة شخصية لبطاقة عملك/],
    ['photo.small', 'photo', /a larger photo of yourself/, /صورة شخصية أكبر/],
    ['name.ar.missing', 'nameAr', /your name in Arabic/, /اسمك مكتوبًا بالعربية/],
    ['name.en.missing', 'nameEn', /your name in English/, /اسمك مكتوبًا بالإنجليزية/],
    ['title.missing', 'titleAr', /your job title in Arabic/, /مسماك الوظيفي بالعربية/],
    ['title.missing', 'titleEn', /your job title in English/, /مسماك الوظيفي بالإنجليزية/],
    ['phone.missing', 'mobile', /which mobile number should be/, /رقم الجوال المطلوب/],
    ['phone.damaged', 'phone', /which phone number should be .+ looks wrong/, /رقم الهاتف المطلوب .+ فيه خطأ/],
    ['email.missing', 'email', /which e-mail address should be in your signature\?/, /عنوان البريد المطلوب في توقيعك\./],
    ['email.broken', 'email', /which e-mail address .+ looks wrong/, /عنوان البريد المطلوب .+ يبدو خاطئًا/],
    ['email.domain', 'email', /which e-mail address .+ looks wrong/, /عنوان البريد المطلوب .+ يبدو خاطئًا/],
  ] as const) {
    const asked = ask(code, field)!
    assert.match(asked.en, en)
    assert.match(asked.ar, ar)
    assert.match(asked.en, /^Hello Khalid, .+[.?] Thank you\.$/)
    assert.match(asked.ar, /^مرحبًا خالد، نرجو إرسال .+\. شكرًا لك\.$/)
  }
  for (const code of ['name.long', 'name.en.form', 'person.twice', 'mobile.twice', 'photo.unknown'] as const) {
    assert.equal(ask(code, 'nameEn'), undefined, `${code}: the office settles that itself`)
  }
  for (const code of ['number.twice', 'phone.damaged'] as const) {
    assert.equal(ask(code, 'number'), undefined, 'the office gives out the numbers, so Khalid cannot know')
  }
})
