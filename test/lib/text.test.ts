// Names, lines and signs. No page and no measuring here.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bare, clean, cleanLines, dirOf, fold, hangs, initial, splitName, tidyName, wrap } from '../../src/lib/text.ts'

test('a line takes its direction from its first letter', () => {
  for (const [line, dir] of [['نورة Noura', 'rtl'], ['Noura نورة', 'ltr'], ['1042 نورة', 'rtl'], ['+966 00 555 0142', 'ltr'], ['(الرياض)', 'rtl'], ['', 'ltr']] as const) assert.equal(dirOf(line), dir, line)
})

test('عبد الرحمن is one first name, and "Dr." belongs to the name but is not the name', () => {
  assert.deepEqual(splitName('عبد الرحمن بن صالح الحمدان'), { first: 'عبد الرحمن', rest: 'بن صالح الحمدان' })
  assert.deepEqual(splitName('Abeer Al-Nasser'), { first: 'Abeer', rest: 'Al-Nasser' })
  assert.deepEqual(splitName('د. هند الريحاني'), { first: 'د. هند', rest: 'الريحاني' })
  assert.deepEqual([splitName('نورة'), splitName('')], [{ first: 'نورة', rest: '' }, { first: '', rest: '' }])
  for (const [name, plain] of [['Dr. Hind Al-Rayhani', 'Hind Al-Rayhani'], ['م. زياد الفران', 'زياد الفران'], ['Drew Hill', 'Drew Hill'], ['محمد علي', 'محمد علي']] as const) assert.equal(bare(name), plain)
})

test('English names out of a program: capitals, small letters and the family name first', () => {
  const same: [string, string[]][] = [['Huda Al-Warraq', ['HUDA AL-WARRAQ', 'huda  al-warraq', 'Al-Warraq, Huda', 'AL-WARRAQ,HUDA', 'Huda Al-Warraq']], ['Khalid bin Saad Al Harbi', ['KHALID BIN SAAD AL HARBI']], ["Dr. Maya D'Souza", ["DR. MAYA D'SOUZA"]], ["Mo'ayad Uddin", ["MO'AYAD UDDIN"]], ['José Muñoz', ['JOSÉ MUÑOZ']]]
  for (const [want, names] of same) for (const name of names) assert.equal(tidyName(name), want)
  for (const name of ['AJ', 'McDonald', 'Mary-ann de Souza', 'Al Harbi', 'Huda ALWARRAQ', 'هدى الوراق']) assert.equal(tidyName(name), name, 'written like this on purpose')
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
  for (const [a, b] of [['أحمد', 'احمد'], ['مكتبة', 'مكتبه'], ['هِنْد', 'هند'], ['E-Mail', 'e mail'], ['jobTitle', 'Job Title'], ['رقم ١٢', 'رقم 12']] as const) assert.equal(fold(a), fold(b), a)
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

test('بن and bin never stand at the end of a line when there is room', () => {
  assert.deepEqual(by('عبد الرحمن بن صالح الحمدان', 16), ['عبد الرحمن', 'بن صالح الحمدان'])
  assert.deepEqual(by('Khalid bin Fahd Al Harbi', 18), ['Khalid bin Fahd', 'Al Harbi'])
})

test('two lines are filled evenly, and a break that a person typed stays', () => {
  assert.deepEqual(by('one two three four five six', 22, true), ['one two three', 'four five six'])
  assert.deepEqual(by('في\nبيتنا', 99, true), ['في', 'بيتنا'])
})
