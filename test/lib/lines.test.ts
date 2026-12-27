// What is said about the whole list at once, and how somebody works through the rest: the button "6 to fix", the lines under
// the head of the list, and what their buttons do.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  accept, checkPeople, countOf, nextToFix, shortenAll, tidyAll, toFix, withoutSecond, type Code, type Problem,
} from '../../src/lib/checks.ts'
import { FIELDS, type Person } from '../../src/lib/person.ts'
import { linesOf, sentence, type Line } from '../../src/lib/say.ts'

const FIRST = ['Huda', 'Khalid', 'Reem', 'Nawaf', 'Maha', 'Yousef', 'Lama', 'Salman', 'Nada', 'Faris']
const LAST = ['Al-Warraq', 'Al-Haddad', 'Al-Sarhan']
const ARABIC = ['هدى', 'خالد', 'ريم', 'نواف', 'مها', 'يوسف', 'لمى', 'سلمان', 'ندى', 'فارس'], FAMILY = ['الوراق', 'الحداد', 'السرحان']
/** 30 people without a mistake. */
const team = (): Person[] => Array.from({ length: 30 }, (_, i): Person => ({
  id: `p${i}`,
  nameAr: `${ARABIC[i % 10]} ${FAMILY[Math.floor(i / 10)]}`,
  nameEn: `${FIRST[i % 10]} ${LAST[Math.floor(i / 10)]}`,
  titleAr: 'محاسب',
  titleEn: 'Accountant',
  number: `01${String(i).padStart(2, '0')}`,
  mobile: `+966 00 123 45${String(i).padStart(2, '0')}`,
  email: `${FIRST[i % 10]!.toLowerCase()}${i}@example.com`,
  photo: `${i}.jpg`,
}))
const changed = (change: (person: Person, i: number) => void) => { const people = team(); people.forEach(change); return people }
const check = (people: Person[], more = {}) => checkPeople(people, { shown: [...FIELDS], sample: true, ...more })
const lines = (people: Person[], more = {}) => linesOf(check(people, more), people)
const said = ({ head, text, act, other }: Line) => [
  ...(head ? [head.en] : []),
  text.en,
  ...[act, other].flatMap(one => (one ? [`${one.does}: ${one.label.en}`] : [])),
]
const saidAr = ({ head, text, act, other }: Line) => [
  ...(head ? [head.ar] : []),
  text.ar,
  ...[act, other].flatMap(one => (one ? [one.label.ar] : [])),
]

test('a list without a mistake has no line and nothing to fix', () => {
  assert.deepEqual([check(team()), lines(team()), countOf([])], [[], [], { fix: 0, ask: 0 }])
})

test('one mistake in most of the list: a heading with the number of people, what helps, and the button for it', () => {
  const AGAIN = 'again: Paste the list again'
  const RIGHT = 'keep: All are right'
  const COLUMN = 'This looks like one mistake in the whole list, such as a wrong column.'
  const cases: [Code, Person[], string[], object?][] = [
    [
      'phone.damaged',
      changed(p => { p.mobile = '9.66E+11' }),
      [
        'Numbers cut short by Excel: 30',
        'Excel shortened these numbers and the rest of them is gone. Make the column wider in Excel and copy the list again, or open the .xlsx file itself here.',
        AGAIN,
      ],
    ],
    [
      'name.lost',
      changed(p => { p.nameAr = '???? ???????' }),
      [
        'Names that lost their letters: 30',
        'The letters of these names were lost when the file was saved. Save the list as .xlsx and open it again.',
        AGAIN,
      ],
    ],
    [
      'person.twice',
      [...team(), ...changed(p => { p.id += 'b' })],
      ['Names in the list twice: 60', 'Most people are in the list more than once. Perhaps it was pasted twice.', AGAIN, RIGHT],
    ],
    [
      'number.twice',
      changed(p => { p.number = '0101' }),
      [
        'Staff numbers used twice: 30',
        '30 people have the staff number 0101. Perhaps this column does not hold the staff numbers.',
        AGAIN,
        RIGHT,
      ],
    ],
    ['phone.short', changed(p => { p.mobile = p.mobile!.slice(0, -1) }), ['Numbers too short: 30', COLUMN, AGAIN, RIGHT]],
    ['phone.long', changed(p => { p.mobile += '1' }), ['Numbers too long: 30', COLUMN, AGAIN, RIGHT]],
    ['phone.letter', changed(p => { p.mobile = '05220O0967' }), ['Numbers with letters in them: 30', COLUMN, AGAIN, RIGHT]],
    [
      'email.broken',
      changed(p => { p.email = p.email!.replace('@', ' at ') }),
      ['E-mail addresses that look wrong: 30', COLUMN, AGAIN, RIGHT],
    ],
    ['name.ar.letters', changed(p => { p.nameAr = p.nameEn! }), ['Names not in Arabic letters: 30', COLUMN, AGAIN, RIGHT]],
    ['name.en.letters', changed(p => { p.nameEn = p.nameAr! }), ['Names not in English letters: 30', COLUMN, AGAIN, RIGHT]],
    [
      'name.en.missing',
      changed((p, i) => { if (i > 7) delete p.nameEn }),
      [
        'No English name: 22',
        '22 people have no English name, among them ندى الوراق, فارس الوراق, هدى الحداد. Is that right?',
        AGAIN,
        'keep: Use Arabic only',
      ],
    ],
  ]
  for (const [code, people, words] of cases) {
    const problems = check(people), [line, ...rest] = linesOf(problems, people)
    assert.deepEqual([line!.problem.code, said(line!), rest], [code, words, []])
    assert.deepEqual(countOf(problems), { fix: 1, ask: 0 }, 'one cause is one thing to fix')
    for (const text of saidAr(line!)) assert.match(text, /[ء-ي]/)
  }
  const about = (code: Code, field: Problem['field']) =>
    linesOf([{ code, field, sure: true, others: team().map(({ id }) => id) }], team()).map(said)
  assert.deepEqual(about('photo.small', 'photo'), [[
    'Photos too small: 30', 'These photos are too small for print.', 'photos: Add photos', 'keep: Print them like this',
  ]])
  assert.deepEqual(about('text.long', 'titleEn'), [[
    'Texts too long for their place: 30',
    'Job title in English: these texts only fit in letters that are too small to read.',
    'keep: Leave them as they are',
  ]])
})

test('a wrong column with a few different values is said without naming one of them', () => {
  const twice = (field: 'number' | 'mobile' | 'email', values: string[]) => {
    const people = changed((p, i) => { p[field] = values[i % 15]! })
    return [lines(people).map(said), lines(people).map(saidAr)]
  }
  const Fifteen = Array.from({ length: 15 }, (_, i) => String(i))
  assert.deepEqual(twice('number', Fifteen.map(i => `S${i}`)), [
    [[
      'Staff numbers used twice: 30',
      'Most staff numbers are used more than once. Perhaps this column does not hold the staff numbers.',
      'again: Paste the list again',
      'keep: All are right',
    ]],
    [['أرقام وظيفية مكررة: 30', 'معظم الأرقام الوظيفية مكررة. ربما ليس هذا عمود الرقم الوظيفي.', 'لصق القائمة من جديد', 'كلها صحيحة']],
  ])
  assert.deepEqual(twice('mobile', Fifteen.map(i => `+966 00 123 46${i.padStart(2, '0')}`)), [
    [['Most mobile numbers are used more than once. Is that right?', 'keep: It is right as it is']],
    [['معظم أرقام الجوال مكررة. هل هذا مقصود؟', 'صحيح كما هو']],
  ])
  assert.deepEqual(twice('email', Fifteen.map(i => `branch${i}@example.com`)), [
    [['Most e-mail addresses are used more than once. Is that right?', 'keep: It is right as it is']],
    [['معظم عناوين البريد مكررة. هل هذا مقصود؟', 'صحيح كما هو']],
  ])
})

test('questions and choices about the whole list: each one line, in a fixed order, and none of them is counted', () => {
  const some = (count: number, change: (person: Person) => void) => changed((p, i) => { if (i < count) change(p) })
  const cases: [string[], string[], Person[], object?][] = [
    [
      ['Your list has Arabic names only, so everything is made in Arabic.', 'language: Change', 'keep: It is right as it is'],
      ['في قائمتك أسماء عربية فقط، لذلك كل شيء بالعربية.', 'تعديل', 'صحيح كما هو'],
      changed(p => { delete p.nameEn; delete p.titleEn }),
    ],
    [
      ['Your list has English names only, so everything is made in English.', 'language: Change', 'keep: It is right as it is'],
      ['في قائمتك أسماء إنجليزية فقط، لذلك كل شيء بالإنجليزية.', 'تعديل', 'صحيح كما هو'],
      changed(p => { delete p.nameAr; delete p.titleAr }),
    ],
    [
      ['No photos yet.', 'photos: Add photos', 'keep: Make the cards without photos'],
      ['لا توجد صور بعد.', 'إضافة الصور', 'بطاقات بلا صور'],
      changed(p => { delete p.photo }),
    ],
    [
      ['The list names photos that have not been added yet.', 'photos: Add photos', 'keep: Make the cards without photos'],
      ['في القائمة أسماء صور لم تُضف بعد.', 'إضافة الصور', 'بطاقات بلا صور'],
      team(),
      { hasPicture: () => false },
    ],
    [
      ['8 people have the same mobile number. Is that right?', 'keep: It is right as it is'],
      ['رقم الجوال نفسه عند 8 موظفين. هل هذا مقصود؟', 'صحيح كما هو'],
      some(8, p => { p.mobile = '+966 00 123 4500' }),
    ],
    [
      ['12 people have the same e-mail address. Is that right?', 'keep: It is right as it is'],
      ['عنوان البريد نفسه عند 12 موظفًا. هل هذا مقصود؟', 'صحيح كما هو'],
      some(12, p => { p.email = 'sales@example.com' }),
    ],
    [
      ['The mobile numbers in this list are examples. Nobody can be reached on them.', 'keep: It is right as it is'],
      ['أرقام الجوال في هذه القائمة للتجربة، ولا تصل إلى أحد.', 'صحيح كما هو'],
      team(),
      { sample: false },
    ],
    [
      [
        '6 people have no e-mail address, among them Huda Al-Warraq, Khalid Al-Warraq, Reem Al-Warraq. Is that right?',
        'keep: Leave it empty',
      ],
      ['6 موظفين بلا بريد إلكتروني، منهم هدى الوراق وخالد الوراق وريم الوراق. هل هذا مقصود؟', 'تركه فارغًا'],
      some(6, p => { delete p.email }),
    ],
    [
      ['7 people have no photo, among them Huda Al-Warraq, Khalid Al-Warraq, Reem Al-Warraq. Is that right?', 'keep: Leave it empty'],
      ['7 موظفين بلا صورة، منهم هدى الوراق وخالد الوراق وريم الوراق. هل هذا مقصود؟', 'تركه فارغًا'],
      some(7, p => { delete p.photo }),
    ],
    [
      ['These English names are all in capital letters.', 'tidy: Write them all like Huda Al-Warraq', 'keep: It is right as it is'],
      ['هذه الأسماء الإنجليزية مكتوبة كلها بأحرف كبيرة.', 'كتابتها كلها مثل Huda Al-Warraq', 'صحيح كما هو'],
      some(6, p => { p.nameEn = p.nameEn!.toUpperCase() }),
    ],
  ]
  for (const [en, ar, people, more] of cases) {
    const found = lines(people, more), [line] = found
    assert.deepEqual([found.map(said), found.map(saidAr)], [[en], [ar]])
    assert.deepEqual(countOf(check(people, more)), { fix: 0, ask: 0 })
    assert.deepEqual(lines(accept(people, line!.problem), more), [], `one answer settles it: ${en[0]}`)
  }
  const long: Problem = { code: 'name.long', field: 'nameAr', sure: false, others: team().slice(0, 12).map(({ id }) => id) }
  const [line] = linesOf([long], team())
  assert.deepEqual(
    [said(line!), saidAr(line!)],
    [
      ['12 names are too long for the card.', 'shorten: Use first and last name', 'keep: Leave them as they are'],
      ['12 اسمًا أطول من مكانه على البطاقة.', 'الاكتفاء بالاسم الأول واسم العائلة', 'إبقاؤها كما هي'],
    ])

  const all = changed((p, i) => {
    delete p.nameAr
    delete p.titleAr
    delete p.photo
    p.nameEn = p.nameEn!.toUpperCase()
    if (i < 6) delete p.email
    if (i < 8) p.mobile = '+966 00 123 4500'
    p.number = '7'
  })
  const problems = [...check(all), long]
  assert.deepEqual(
    linesOf(problems, all).map(({ problem }) => problem.code),
    ['number.twice', 'name.ar.missing', 'photo.missing', 'name.long', 'mobile.twice', 'email.missing', 'name.en.form'],
    'the mistake comes first')
})

test('names in one language are said once, whatever the pages show: they follow the list', () => {
  const english = changed(p => { delete p.nameAr })
  const codes = (people: Person[], shown: string[]) =>
    check(people, { shown }).map(({ code, sure, others }) => [code, sure, others?.length])
  assert.deepEqual(
    codes(english, ['nameEn']),
    [['name.ar.missing', false, 30]],
    'the pages show English names only, because there are no others')
  assert.deepEqual(codes(english, ['nameAr', 'nameEn']), [['name.ar.missing', false, 30]])
  assert.deepEqual(codes(english, ['mobile']), [], 'no name is printed, so nothing is said about names')
  assert.deepEqual(codes(team(), ['nameEn']), [], 'the office chose English for a list that has both')
  const nearly = changed((p, i) => { if (i > 2) delete p.nameAr })
  assert.deepEqual(codes(nearly, ['nameEn']), [['name.ar.missing', false, 27]])
  assert.equal(
    lines(nearly, { shown: ['nameEn'] })[0]!.text.en,
    'Most names in your list are in English only, so everything is made in English.')
  assert.equal(lines(nearly, { shown: ['nameEn'] })[0]!.text.ar, 'معظم الأسماء في قائمتك بالإنجليزية فقط، لذلك كل شيء بالإنجليزية.')
  assert.deepEqual(
    codes(nearly, ['nameAr', 'nameEn']),
    [['name.ar.missing', true, 27]],
    'the office wants both all the same, so these names are missing')
})

test('what nobody in the list has is not mentioned: the office knows what its own list holds', () => {
  const people = changed(p => { delete p.number; delete p.email; delete p.titleAr; delete p.titleEn; delete p.mobile })
  assert.deepEqual(
    check(people).map(({ code }) => code),
    ['number.missing', 'phone.missing', 'email.missing', 'title.missing', 'title.missing'],
    'the library knows it')
  assert.deepEqual(lines(people), [])
})

test('a list of names that was pasted twice is one thing to fix, although nothing else tells that it is the same person', () => {
  const names = team().map(({ id, nameAr }) => ({ id, nameAr: nameAr! }))
  const people = [...names, ...names.map(person => ({ ...person, id: `${person.id}b` }))]
  const problems = checkPeople(people, { shown: ['nameAr'] })
  assert.deepEqual(countOf(problems), { fix: 1, ask: 0 })
  assert.deepEqual(linesOf(problems, people).map(({ problem }) => problem.code), ['person.twice', 'name.en.missing'])
})

test('"6 to fix": what is certain is counted and comes first. Questions follow when nothing certain is left', () => {
  const people = changed((p, i) => {
    if (i === 3) p.nameEn = p.nameEn!.toUpperCase()
    if (i === 5 || i === 20) p.mobile = '+966 00 123 456'
    if (i === 9 || i === 10) p.number = '0109'
    if (i === 25) p.mobile = '+966 00 123 4501'
  })
  const problems = check(people)
  assert.deepEqual(countOf(problems), { fix: 3, ask: 2 }, 'two people with one number are one thing')
  const round = (problems: Problem[], from?: string) => {
    const all: string[] = []
    for (let at = from, i = 0; i < 4; i++) { at = nextToFix(problems, people, at)!.person!; all.push(at) }
    return all
  }
  assert.deepEqual(round(problems), ['p5', 'p9', 'p20', 'p5'])
  assert.deepEqual(round(problems, 'p7'), ['p9', 'p20', 'p5', 'p9'], 'from the row that was clicked')
  const asked = check(changed((p, i) => { if (i === 3) p.nameEn = p.nameEn!.toUpperCase(); if (i === 25) p.mobile = '+966 00 123 4501' }))
  assert.deepEqual([countOf(asked), round(asked)], [{ fix: 0, ask: 2 }, ['p1', 'p3', 'p1', 'p3']])
  assert.equal(toFix(problems).length, 5)
})

test('remarks about a look are said beside the look and never counted, also when only some people have them', () => {
  const problems: Problem[] = [
    { code: 'signature.long', field: 'signature', sure: true, others: ['p1', 'p2'] },
    { code: 'signature.long', field: 'signature', sure: true, person: 'p1' },
    { code: 'words.long', field: 'greeting', sure: true, part: 'greetingAr' },
    { code: 'logo.small', field: 'logo', sure: true },
  ]
  assert.deepEqual([countOf(problems), nextToFix(problems, team()), linesOf(problems, team())], [{ fix: 0, ask: 0 }, undefined, []])
})

test('what the buttons do: for everybody whom the line is about, and for nobody else', () => {
  const people = team().map((person, i) =>
    (i < 6
      ? { ...person, nameAr: 'المهندس عبدالرحمن بن عبدالعزيز الشرباتي', nameEn: 'ENG. ABDULRAHMAN BIN ABDULAZIZ AL-SHARABATI' }
      : person))
  const others = people.slice(0, 6).map(({ id }) => id)
  const before = structuredClone(people)
  const short = shortenAll(people, { code: 'name.long', field: 'nameAr', sure: false, others })
  assert.deepEqual(
    short.slice(0, 6).map(({ short }) => short),
    Array(6).fill({ nameAr: 'المهندس عبدالرحمن الشرباتي', nameEn: 'ENG. ABDULRAHMAN AL-SHARABATI' }))
  assert.deepEqual(short.slice(6), people.slice(6))
  const tidy = tidyAll(people, { code: 'name.en.form', field: 'nameEn', sure: false, others })
  assert.deepEqual(
    [tidy[0]!.nameEn, tidy[0]!.nameAr, tidy.slice(6)],
    ['Eng. Abdulrahman bin Abdulaziz Al-Sharabati', people[0]!.nameAr, people.slice(6)])
  assert.deepEqual(people, before, 'the old list stays as it was, for Undo')
})

test('"Remove the second one": of two rows for one person the lower one goes, from whichever row it is said', () => {
  const people = team().flatMap((person, i) => (i === 3 ? [person, { ...person, id: 'again' }] : [person])), both = check(people)
  assert.deepEqual(both.map(({ code, person }) => [code, person]), [['person.twice', 'p3'], ['person.twice', 'again']])
  assert.deepEqual(sentence(both[0]!, people).drop, { ar: 'حذف الثاني', en: 'Remove the second one' })
  for (const problem of both) assert.deepEqual(withoutSecond(people, problem), team())
})
