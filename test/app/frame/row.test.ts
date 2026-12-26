// A row says in both languages what the design says about each mistake, and the circle goes around the right detail.
import { mock, test } from 'node:test'
import assert from 'node:assert/strict'
import { briefly, rowOf, type Cell, type Row } from '../../../src/app/frame/row.ts'
import type { Field, Lang, Person, Problem } from '../../../src/lib/index.ts'
import { EXAMPLE, MISTAKES, office, plain, problemsOf, spoilt } from './mistakes.ts'

// The clock stands still, so the page never runs out of time for its checks.
mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 11, 24, 6) })

const COLUMNS: Record<Lang, Field[]> = {
  en: ['number', 'photo', 'nameEn', 'titleEn', 'nameAr', 'titleAr', 'mobile'],
  ar: ['number', 'photo', 'nameAr', 'titleAr', 'nameEn', 'titleEn', 'mobile'],
}
const LANGUAGES = ['en', 'ar'] as const
const cellOf = ({ cells }: Row, field: Field): Cell | undefined => cells.find(cell => cell.field === field)
const row = (person: Person, lang: Lang, problems = problemsOf([person])): Row => rowOf(person, problems, COLUMNS[lang], lang)

test('somebody without a mistake: the details in the order of the columns, and one sentence for a screen reader', () => {
  const huda = office()[1]!
  const { cells, ...rest } = row(huda, 'en', [])
  assert.deepEqual(rest, { id: 'p2', spoken: '0102, Huda Al-Warraq, Accountant, +966 00 123 4501' })
  assert.deepEqual(cells, [
    { field: 'number', text: '0102', dir: 'ltr', empty: false, circle: false },
    { field: 'photo', text: 'p2.jpg', dir: 'ltr', empty: false, circle: false },
    { field: 'nameEn', text: 'Huda Al-Warraq', dir: 'ltr', empty: false, circle: false },
    { field: 'titleEn', text: 'Accountant', dir: 'ltr', empty: false, circle: false },
    { field: 'nameAr', text: 'هدى الوراق', dir: 'rtl', empty: false, circle: false },
    { field: 'titleAr', text: 'محاسب', dir: 'rtl', empty: false, circle: false },
    { field: 'mobile', text: '+966 00 123 4501', dir: 'ltr', empty: false, circle: false },
  ])
  assert.equal(row(huda, 'ar', []).spoken, '0102، هدى الوراق، محاسب، +966 00 123 4501')
})

test('a number is shown in one spelling, and what is no number as it was typed', () => {
  const show = (mobile: string, more: Partial<Parameters<typeof rowOf>[5]> = {}): string =>
    cellOf(rowOf({ id: 'p1', nameEn: 'Huda', mobile }, [], ['mobile'], 'en', undefined, more), 'mobile')!.text
  assert.equal(show('052 2000967'), '+966 52 200 0967')
  assert.equal(show('٠٥٢٢٠٠٠٩٦٧'), '٠٥٢٢٠٠٠٩٦٧', 'whoever writes Arabic digits keeps them')
  assert.equal(show('2214'), '2214')
  assert.equal(show('9.66E+11'), '9.66E+11')
  assert.equal(show('0522000967', { home: 'AE' }), '+971 52 200 0967')
})

const NAMES = { ar: 'nameAr', en: 'nameEn' } as const

test('for every mistake the words of the design, the circle where it is certain, and both for a screen reader', () => {
  for (const mistake of [...MISTAKES, EXAMPLE]) {
    const { people, problems } = spoilt(mistake), person = people.find(({ id }) => id === mistake.person)!
    for (const [i, lang] of LANGUAGES.entries()) {
      const { note, cells, spoken } = row(person, lang, problems)
      const circles = cells.filter(({ circle }) => circle).map(({ field }) => field)
      assert.deepEqual([plain(note!.text), note!.sure], [mistake.note[i], !mistake.isQuestion], mistake.code)
      // A name that is too long is one mistake in both languages. In the design the circle goes around the one that stands first.
      const at = mistake.code === 'name.long' ? NAMES[lang] : mistake.field
      assert.deepEqual(circles, mistake.isQuestion ? [] : [at], mistake.code)
      assert.ok(plain(spoken).endsWith(`${lang === 'ar' ? '، ' : ', '}${mistake.note[i]}`), `${mistake.code}: ${spoken}`)
    }
  }
})

test('the words stand in the place of what is missing, below a number, and else below the name in the language of the page', () => {
  const at = (code: string, lang: Lang): Field => {
    const mistake = MISTAKES.find(one => one.code === code)!, { people, problems } = spoilt(mistake)
    return row(people.find(({ id }) => id === mistake.person)!, lang, problems).note!.at
  }
  assert.deepEqual(['name.ar.missing', 'phone.missing', 'phone.short', 'email.missing', 'title.missing'].map(code => at(code, 'en')),
    ['nameAr', 'mobile', 'mobile', 'email', 'titleAr'])
  for (const code of ['photo.missing', 'photo.small', 'number.twice', 'number.missing', 'email.domain', 'name.long', 'name.en.form']) {
    assert.deepEqual([at(code, 'en'), at(code, 'ar')], ['nameEn', 'nameAr'], code)
  }
  const only: Person = { id: 'p1', nameEn: 'Shafiq Mondal', number: '0101' }
  assert.equal(row(only, 'ar', [{ code: 'number.twice', person: 'p1', field: 'number', sure: true, others: ['p2'] }]).note!.at, 'nameEn')
})

test('a wrong detail that has no column of its own comes as an additional one', () => {
  const [, , , , , maha] = office()
  assert.equal(cellOf(row(maha!, 'en', []), 'email'), undefined)
  const problem: Problem = { code: 'email.domain', person: 'p6', field: 'email', sure: true }
  const wrong = (email: string): Cell => cellOf(row({ ...maha!, email }, 'en', [problem]), 'email')!
  assert.deepEqual(wrong('maha@exmaple.com'), { field: 'email', text: 'maha@exmaple.com', dir: 'ltr', empty: false, circle: true })
  assert.equal(wrong('maha.al-nahhas@exmaple.com').text, '…nahhas@exmaple.com', 'the mistake is mostly at the end of an address')
})

test('two mistakes of one person: two circles, the first one in words, and a screen reader hears both', () => {
  const people = office()
  people[3] = { ...people[3]!, number: '105', mobile: '+966 00 123 456', email: 'reem@exmaple.com' }
  const { cells, note, spoken } = row(people[3], 'en', problemsOf(people))
  assert.deepEqual(cells.filter(({ circle }) => circle).map(({ field }) => field), ['mobile', 'email'])
  assert.deepEqual([note!.text, note!.at], ['One digit short', 'mobile'])
  assert.equal(spoken, '105, Reem Al-Sarhan, Accountant, +966 00 123 456, One digit short, E-mail looks wrong, Zero missing?')
})

test('while certificates are given out, a row says who gets one and nothing about mistakes', () => {
  const people = office()
  delete people[1]!.photo
  const [waleed, huda] = people.map(person => rowOf(person, problemsOf(people), COLUMNS.en, 'en', ['p2']))
  assert.deepEqual([waleed!.tick, huda!.tick, huda!.note], [false, true, undefined])
  assert.equal(huda!.cells.some(({ circle }) => circle), false)
  assert.equal(huda!.spoken, '0102, Huda Al-Warraq, Accountant, +966 00 123 4501, gets a certificate')
  assert.equal(waleed!.spoken, '0101, Waleed Al-Saffar, Accountant, +966 00 123 4500, no certificate')
})

test('where there is little room, a wrong detail stands in its short form', () => {
  const short = (field: Field, text: string): string => briefly({ field, text, dir: 'ltr', empty: false, circle: true })
  assert.equal(short('mobile', '+966 00 123 456'), '00 123 456')
  assert.equal(short('mobile', '0522'), '0522')
  assert.equal(short('email', 'maha@exmaple.com'), '@exmaple.com')
  assert.equal(short('email', 'maha.example.com'), 'maha.example.com')
  assert.equal(short('number', '0118'), '0118')
})
