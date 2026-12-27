// Names, lines and signs. No page and no measuring here.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { bare, clean, cleanLines, dirOf, fold, hangs, initial, shortName, splitName, tidyName, wrap } from '../../src/lib/text.ts'

test('a line takes its direction from its first letter', () => {
  for (const [line, dir] of [
    ['نورة Noura', 'rtl'], ['Noura نورة', 'ltr'], ['1042 نورة', 'rtl'], ['+966 00 555 0142', 'ltr'], ['(الرياض)', 'rtl'],
    ['', 'ltr'],
  ] as const) {
    assert.equal(dirOf(line), dir, line)
  }
})

test('عبد الرحمن is one first name, and "Dr." belongs to the name but is not the name', () => {
  assert.deepEqual(splitName('عبد الرحمن بن صالح الحمدان'), { first: 'عبد الرحمن', rest: 'بن صالح الحمدان' })
  assert.deepEqual(splitName('Abeer Al-Nasser'), { first: 'Abeer', rest: 'Al-Nasser' })
  assert.deepEqual(splitName('د. هند الريحاني'), { first: 'د. هند', rest: 'الريحاني' })
  assert.deepEqual([splitName('نورة'), splitName('')], [{ first: 'نورة', rest: '' }, { first: '', rest: '' }])
  for (const [name, plain] of [
    ['Dr. Hind Al-Rayhani', 'Hind Al-Rayhani'],
    ['م. زياد الفران', 'زياد الفران'],
    ['Drew Hill', 'Drew Hill'],
    ['محمد علي', 'محمد علي'],
  ] as const) {
    assert.equal(bare(name), plain)
  }
})

test('صلاح الدين is one name in two words, at the beginning and at the end of a name', () => {
  for (const first of [
    'صلاح الدين', 'نور الدين', 'علاء الدين', 'سيف الإسلام', 'جاد الله', 'نور الهدى', 'زين العابدين', 'فاطمة الزهراء', 'سيف الرحمن', 'ضياء الحق',
    'Salah Al-Din', 'Salah El Din', 'Noor Eldin', 'Nour Al Deen', 'Saif Al-Islam', 'Gad Allah', 'Nour El-Hoda', 'Zain Al-Abidin', 'Salah Uddin',
    'SALAH ALDIN', 'Alaa El-Deen', 'د. صلاح الدين', 'Eng. Alaa Eldin', 'Zia ud Din',
  ]) {
    const isArabic = /[ء-ي]/.test(first), [father, family] = isArabic ? ['محمد', 'الحربي'] : ['Mohammed', 'Al-Harbi']
    assert.deepEqual(splitName(`${first} ${family}`), { first, rest: family })
    assert.equal(shortName(`${first} ${father} ${family}`), `${first} ${family}`)
    assert.equal(splitName(first).rest, '', first)
    const half = bare(first)
    assert.equal(shortName(`${father} ${father} ${half}`), `${father} ${half}`)
    assert.equal(shortName(`${father} ${half}`), `${father} ${half}`)
  }
  for (const [name, first] of [['Ahmed Din', 'Ahmed'], ['Rafiqul Islam', 'Rafiqul'], ['هدى الدباغ', 'هدى'], ['Edin Hill', 'Edin'], ['Sara Al-Dinar', 'Sara']]) {
    assert.equal(splitName(name!).first, first)
  }
})

test('a title stays with the first name, however it is typed, and a name that only looks like a title stays a name', () => {
  for (const title of [
    'المهندس ', 'المهندسة ', 'مهندس / ', 'الدكتور/', 'الأستاذ الدكتور ', 'م.', 'م / ', 'م ', 'د/ ', 'أ. د. ', 'أ.د/ ', 'ا.د. ',
    'Dr.', 'Dr ', 'Eng/ ', 'Engr. ', 'Prof. Dr. ', 'MR. ', 'Miss ',
  ])
    assert.deepEqual(
      [bare(`${title}زياد الفران`), splitName(`${title}زياد الفران`)],
      ['زياد الفران', { first: `${title}زياد`, rest: 'الفران' }],
      title)
  for (const name of ['مهندس', 'أستاذة', 'دانة العطار', 'أم خالد', 'Drew Hill', 'Archie Moss', 'Missy Hill']) assert.equal(bare(name), name)
  assert.deepEqual(
    splitName('السيد أحمد علي الموسوي'),
    { first: 'السيد أحمد', rest: 'علي الموسوي' },
    'a title or a name, so the word after it stays with it')
  assert.deepEqual([initial('المهندسة هدى الوراق'), initial('Eng. Dana Hill')], ['هـ', 'D'])
})

test('the short form of a name: first name and family name, with the title and all parts that belong to them', () => {
  for (const [full, short] of [
    ['محمد بن عبدالله السرحان', 'محمد السرحان'],
    ['فهد بن محمد آل سعيد', 'فهد آل سعيد'],
    ['عبد الرحمن محمد الشهري', 'عبد الرحمن الشهري'],
    ['أبو بكر صالح الحربي', 'أبو بكر الحربي'],
    ['د. هند سالم الحربي', 'د. هند الحربي'],
    ['المهندس عبدالرحمن بن عبدالعزيز بن عبدالمحسن الشرباتي', 'المهندس عبدالرحمن الشرباتي'],
    ['الأستاذ الدكتور خالد بن سعد العتيبي', 'الأستاذ الدكتور خالد العتيبي'],
    ['سارة محمد أبو زيد', 'سارة أبو زيد'],
    ['أحمد محمد بو خمسين', 'أحمد بو خمسين'],
    ['محمد أحمد عبد الله', 'محمد عبد الله'],
    ['السيد أحمد علي الموسوي', 'السيد أحمد الموسوي'],
    ['Eng. Abdulrahman bin Abdulaziz bin Abdulmohsen Al-Sharabati', 'Eng. Abdulrahman Al-Sharabati'],
    ['Abdul Rahman Mohammed Al Shehri', 'Abdul Rahman Al Shehri'],
    ['Syed Ali Hassan Naqvi', 'Syed Ali Naqvi'],
    ['Maria Cristina Dela Cruz', 'Maria Dela Cruz'],
    ['Maria Luisa de los Santos', 'Maria de los Santos'],
    ['Mary K. Johnson', 'Mary Johnson'],
    ['John Paul Smith Jr.', 'John Smith Jr.'],
    ['Zia ud Din Ahmed Khan', 'Zia ud Din Khan'],
  ] as const) assert.equal(shortName(full), short)
})

test('the short form never invents a father or a family, and a name that is short already stays as it is', () => {
  for (const [full, short] of [
    ['سعد بن عبدالله بن محمد', 'سعد بن عبدالله'],
    ['محمد بن عبد الله بن سعد', 'محمد بن عبد الله'],
    ['محمد بن أبي بكر بن علي', 'محمد بن أبي بكر'],
    ['Saad bin Abdullah bin Mohammed', 'Saad bin Abdullah'],
  ] as const) assert.equal(shortName(full), short)
  for (const name of [
    'هدى الوراق', 'Huda Al-Warraq', 'خالد بن الوليد', 'علي بن أبي طالب', 'محمد عبد الله', 'الشيخ محمد عبدالله', 'السيد أحمد',
    'محمد سعد بن عبدالله', 'آل سعيد', 'هدى', 'Cher', 'Muhammad Shafiq ur Rehman', 'Ana de la Cruz', 'MOHAMMED ABDUL KAREEM', '',
  ]) {
    assert.equal(shortName(name), name)
  }
})

test('200 names: the short form is never longer, keeps the first and the last word, and is the same the second time', () => {
  const names = readFileSync(new URL('../files/names-200.txt', import.meta.url), 'utf8')
    .trim()
    .split('\n')
    .slice(1)
    .flatMap(line => line.split('\t'))
  assert.equal(names.length, 400)
  for (const name of names) {
    const short = shortName(name)
    assert.ok(
      short.length <= name.length && short.split(' ')[0] === name.split(' ')[0] && short.split(' ').at(-1) === name.split(' ').at(-1),
      `${name}: ${short}`)
    assert.equal(shortName(short), short)
  }
})

test('English names out of a program: capitals, small letters and the family name first', () => {
  const same: [string, string[]][] = [
    ['Huda Al-Warraq', ['HUDA AL-WARRAQ', 'huda  al-warraq', 'Al-Warraq, Huda', 'AL-WARRAQ,HUDA', 'Huda Al-Warraq']],
    ['Khalid bin Saad Al Harbi', ['KHALID BIN SAAD AL HARBI']],
    ["Dr. Maya D'Souza", ["DR. MAYA D'SOUZA"]],
    ["Mo'ayad Uddin", ["MO'AYAD UDDIN"]],
    ['José Muñoz', ['JOSÉ MUÑOZ']],
  ]
  for (const [want, names] of same) for (const name of names) assert.equal(tidyName(name), want)
  for (const name of ['AJ', 'McDonald', 'Mary-ann de Souza', 'Al Harbi', 'Huda ALWARRAQ', 'هدى الوراق']) {
    assert.equal(tidyName(name), name, 'written like this on purpose')
  }
})

test('a first letter alone looks like a letter alone', () => {
  assert.deepEqual(['هدى', 'وليد', 'د. هند', 'dana'].map(initial), ['هـ', 'و', 'هـ', 'D'])
})

test('typed text loses its hidden signs, and letters out of a PDF become normal letters', () => {
  assert.equal(clean('  Abeer\u202E Al\u0000-Nasser \n '), 'Abeer Al-Nasser')
  assert.equal(clean('\uFEE3\uFEA4\uFEE4\uFEAA'), 'محمد')
  assert.equal(cleanLines(' عيدكم  \r\n\u200Fمبارك\n'), 'عيدكم\nمبارك', 'a line break in own words was typed on purpose')
})

test('two spellings of one word become the same', () => {
  for (const [a, b] of [
    ['أحمد', 'احمد'], ['مكتبة', 'مكتبه'], ['هِنْد', 'هند'], ['E-Mail', 'e mail'], ['jobTitle', 'Job Title'], ['رقم ١٢', 'رقم 12'],
  ] as const) {
    assert.equal(fold(a), fold(b), a)
  }
})

const by = (words: string, room: number, even = false) => wrap(words, line => line.length, room, even)

test('no line ends with a short word that leads to the next one, unless that would cost a line', () => {
  assert.deepEqual(by('كل عام ووطننا في عز وأمان', 17), ['كل عام ووطننا', 'في عز وأمان'])
  assert.deepEqual(by('كل عام ووطننا في عز وأمان ورخاء', 26, true), ['كل عام ووطننا', 'في عز وأمان ورخاء'])
  assert.deepEqual(by('Clinic of Dr. Hind', 13), ['Clinic of', 'Dr. Hind'])
  assert.deepEqual(by('محمد بن عبد الله', 8), ['محمد بن', 'عبد الله'], 'a break after بن is better than a third line')
  assert.deepEqual(by('عبد الرحمن بن صالح الحمدان', 14), ['عبد الرحمن بن', 'صالح الحمدان'])
  assert.deepEqual(by('عبد الرحمن', 6), ['عبد', 'الرحمن'])
  assert.deepEqual(by('شكر وتقدير إلى', 9), ['شكر', 'وتقدير', 'إلى'])
  assert.deepEqual(by('', 9), [''])
  assert.ok(hangs(['كل عام ووطننا في', 'عز وأمان']) && !hangs(['كل عام', 'ووطننا في']))
})

test('صلاح and الدين stay on one line, and a wish is broken as before', () => {
  assert.deepEqual(by('محمد صلاح الدين الحربي', 16), ['محمد صلاح الدين', 'الحربي'])
  assert.deepEqual(by('محمد خالد صلاح الدين', 14), ['محمد خالد', 'صلاح الدين'])
  assert.deepEqual(by('Mohammed Salah Al Din', 17), ['Mohammed', 'Salah Al Din'])
  assert.ok(hangs(['محمد صلاح', 'الدين']) && !hangs(['وتقبّل', 'الله منّا']))
})

test('بن and bin never stand at the end of a line when there is room', () => {
  assert.deepEqual(by('عبد الرحمن بن صالح الحمدان', 16), ['عبد الرحمن', 'بن صالح الحمدان'])
  assert.deepEqual(by('Khalid bin Fahd Al Harbi', 18), ['Khalid bin Fahd', 'Al Harbi'])
})

test('two lines are filled evenly, and a break that a person typed stays', () => {
  assert.deepEqual(by('one two three four five six', 22, true), ['one two three', 'four five six'])
  assert.deepEqual(by('في\nبيتنا', 99, true), ['في', 'بيتنا'])
})
