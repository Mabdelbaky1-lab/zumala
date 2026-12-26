// The box below a row says in both languages what the design says about each mistake, and what is typed in it settles the mistake.
import { mock, test } from 'node:test'
import assert from 'node:assert/strict'
import { boxOf, withFix, type Typed } from '../../../src/app/frame/box.ts'
import { accept, type Field, type Person, type Problem } from '../../../src/lib/index.ts'
import { SAMPLE_PEOPLE } from '../../files/thirty.ts'
import { SAMPLE } from '../sample.ts'
import { EXAMPLE, MISTAKES, office, plain, problemsOf, spoilt } from './mistakes.ts'

mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 11, 24, 6) })

const LANGUAGES = ['en', 'ar'] as const
const keyOf = ({ person, short, field }: Typed): string => [person, short && 'short', field].filter(Boolean).join(' ')

test('for every mistake the sentence, the fields and the buttons of the design', () => {
  for (const mistake of [...MISTAKES, EXAMPLE]) {
    const { people, problem } = spoilt(mistake)
    for (const [i, lang] of LANGUAGES.entries()) {
      const { title, help, fields, main, take, keep, ask } = boxOf(problem, people, lang, false)
      const said = [title, help, main, take?.label, keep, ask?.text].map(text => text && plain(text))
      const want = [
        mistake.title, mistake.help, mistake.main ?? ['Save and go to the next', 'حفظ والانتقال إلى التالي'], mistake.take, mistake.keep,
        mistake.question,
      ]
      assert.deepEqual(said, want.map(words => words?.[i]), mistake.code)
      assert.deepEqual(Object.fromEntries(fields.map(field => [keyOf(field), field.value])), mistake.fields, mistake.code)
      assert.equal(take?.value, mistake.fix, mistake.code)
    }
  }
})

test('the last mistake is saved, and there is no next one', () => {
  const mistake = MISTAKES.find(({ code }) => code === 'phone.short')!, { people, problem } = spoilt(mistake)
  assert.equal(boxOf(problem, people, 'en', true).main, 'Save')
  assert.equal(boxOf(problem, people, 'ar', true).main, 'حفظ')
})

test('two fields stand in the order of the page, and each says what it is for', () => {
  const labels = (code: string, lang: 'en' | 'ar'): string[] => {
    const { people, problem } = spoilt(MISTAKES.find(one => one.code === code)!)
    return boxOf(problem, people, lang, false).fields.map(({ label, dir }) => `${label}, ${dir}`)
  }
  assert.deepEqual(labels('name.long', 'en'), ['Short name in English, ltr', 'Short name in Arabic, rtl'])
  assert.deepEqual(labels('name.long', 'ar'), ['الاسم المختصر بالعربية, rtl', 'الاسم المختصر بالإنجليزية, ltr'])
  assert.deepEqual(labels('name.ar.missing', 'en'), ['Name in Arabic, rtl', 'Job title in Arabic, rtl'])
  assert.deepEqual(labels('number.twice', 'en'), ['Waleed Al-Saffar, ltr', 'Adeel Rafiq, ltr'])
  assert.deepEqual(labels('number.twice', 'ar'), ['وليد الصفار, ltr', 'عديل رفيق, ltr'])
  assert.deepEqual(labels('phone.short', 'ar'), ['الجوال, ltr'])
})

test('a job title is only asked for together with the name when the list has job titles', () => {
  const people = office().map(({ titleAr: _, titleEn: __, ...person }) => person as Person)
  delete people[2]!.nameAr
  const problem = problemsOf(people).find(({ code }) => code === 'name.ar.missing')
  assert.deepEqual(boxOf(problem!, people, 'en', false).fields.map(keyOf), ['p3 nameAr'])
})

test('a short form that somebody has written already is not proposed again from the start', () => {
  const people = [{ ...SAMPLE_PEOPLE[28]!, short: { nameEn: 'Abdulrahman Sharabati' } }]
  const problem: Problem = { code: 'name.long', person: 'p29', field: 'nameAr', sure: true }
  const values = boxOf(problem, people, 'en', true).fields.map(({ value }) => value)
  assert.deepEqual(values, ['Abdulrahman Sharabati', 'المهندس عبدالرحمن الشرباتي'])
})

test('a question to the person is asked by the first name', () => {
  const { people, problem } = spoilt(MISTAKES.find(({ code }) => code === 'phone.short')!)
  assert.equal(boxOf(problem, people, 'en', false).ask!.label, 'Copy a question for Reem')
  assert.equal(boxOf(problem, people, 'ar', false).ask!.label, 'نسخ سؤال إلى ريم')
})

const typed = (person: string, field: Field, value: string, short?: true): Pick<Typed, 'person' | 'field' | 'short' | 'value'> =>
  ({ person, field, value, ...(short && { short }) })

test('what is typed settles each of the six mistakes of the sample, one after the other', () => {
  const all = SAMPLE.people.map(person => (person.id === 'p25' ? { ...person, photo: 'small.jpg' } : person))
  const codes = (people: Person[]): string[] => problemsOf(people).map(({ code, person }) => `${code} ${person}`)
  const steps: [string, (people: Person[]) => Person[]][] = [
    ['photo.missing p7', people => withFix(people, [typed('p7', 'photo', 'rowena.jpg')])],
    ['name.ar.missing p9', people => withFix(people, [typed('p9', 'nameAr', ' شفيق موندال '), typed('p9', 'titleAr', 'قصّاص أقمشة')])],
    ['phone.short p12', people => withFix(people, [typed('p12', 'mobile', '+966 00 123 4569')])],
    ['number.twice p18', people => withFix(people, [typed('p18', 'number', '0118'), typed('p19', 'number', '0119')])],
    ['photo.small p25', people => withFix(people, [typed('p25', 'photo', 'ramesh.jpg')])],
    ['name.long p29', people => withFix(people, [
      typed('p29', 'nameEn', 'Abdulrahman Al-Sharabati', true), typed('p29', 'nameAr', 'عبدالرحمن الشرباتي', true),
    ])],
  ]
  let people: Person[] = all
  assert.equal(codes(people).length, 7, 'the pair with the same number is said at both')
  for (const [code, fix] of steps) {
    assert.ok(codes(people).includes(code), code)
    people = fix(people)
    assert.ok(!codes(people).includes(code), code)
  }
  assert.deepEqual(codes(people), [])
  assert.equal(people[8]!.nameAr, 'شفيق موندال', 'without the spaces around it')
  assert.equal(people[28]!.nameAr, 'المهندس عبدالرحمن بن عبدالعزيز بن عبدالمحسن الشرباتي', 'the full name stays')
})

test('an invented person who gets another name is somebody real, and one whose number is put right is not', () => {
  const people: Person[] = [{ id: 'p1', nameEn: 'Huda Al-Warraq', mobile: '1', sample: true }]
  assert.equal(withFix(people, [typed('p1', 'nameEn', 'Sara Al-Own')])[0]!.sample, undefined)
  assert.equal(withFix(people, [typed('p1', 'mobile', '0522000967')])[0]!.sample, true)
  assert.equal(withFix(people, [typed('p1', 'nameAr', 'هدى الوراق')])[0]!.sample, true, 'the missing Arabic name is not another name')
})

test('an empty field takes the detail away, a new name takes the short form of the old one with it, and nobody else is touched', () => {
  const people: Person[] = [
    { id: 'p1', nameAr: 'هدى الوراق', nameEn: 'Huda Al-Warraq', mobile: '0522000967', short: { nameAr: 'هدى', nameEn: 'Huda' } },
    { id: 'p2', nameEn: 'Majed Al-Khayyat' },
  ]
  const before = structuredClone(people), after = withFix(people, [typed('p1', 'mobile', '  '), typed('p1', 'nameEn', 'Huda Warraq')])
  assert.deepEqual(after[0], { id: 'p1', nameAr: 'هدى الوراق', nameEn: 'Huda Warraq', short: { nameAr: 'هدى' } })
  assert.equal(after[1], people[1])
  assert.deepEqual(people, before, 'the list of the store is never changed')
  assert.deepEqual(withFix(people, [typed('p1', 'nameAr', '', true), typed('p1', 'nameEn', '', true)])[0]!.short, undefined)
})

test('"It is right as it is" takes the mistake away', () => {
  for (const mistake of MISTAKES.filter(({ keep }) => keep)) {
    const { people, problem } = spoilt(mistake)
    const left = problemsOf(accept(people, problem))
    assert.equal(left.some(({ code, person }) => code === mistake.code && person === mistake.person), false, mistake.code)
  }
})
