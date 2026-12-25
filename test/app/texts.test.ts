// The words of the screens: both languages say the same things, every number is said the right way, and nothing stands there that this page does not say.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TEXTS } from '../../src/app/texts.ts'
import type { Lang } from '../../src/lib/index.ts'

type Say = (...values: unknown[]) => unknown
const NUMBERS = [0, 1, 2, 3, 11, 100]

/** Every text of a language with its place. A text with values is said with every number. */
function textsOf(value: unknown, place: string): [string, string][] {
  if (typeof value === 'string') return [[place, value]]
  if (typeof value === 'function') return NUMBERS.flatMap(n => textsOf((value as Say)(n, 86, 54, false), `${place}(${n})`))
  assert.ok(typeof value === 'object' && value !== null, `${place} is no text`)
  return Object.entries(value).flatMap(([key, inside]) => textsOf(inside, place ? `${place}.${key}` : key))
}
const en = new Map(textsOf(TEXTS.en, '')), ar = new Map(textsOf(TEXTS.ar, '')), both: [Lang, Map<string, string>][] = [['en', en], ['ar', ar]]

test('both languages have the same texts, and none of them is empty', () => {
  assert.deepEqual([...ar.keys()], [...en.keys()])
  assert.ok(en.size > 700, `${en.size} texts`)
  for (const [lang, texts] of both) for (const [place, text] of texts) assert.ok(text.trim(), `${lang} ${place} is empty`)
})

test('numbers are said the way both languages say them', () => {
  const said = (say: (n: number) => string): string[] => NUMBERS.map(say)
  assert.deepEqual(said(TEXTS.en.people), ['0 people', '1 person', '2 people', '3 people', '11 people', '100 people'])
  assert.deepEqual(said(TEXTS.ar.people), ['0 موظف', 'موظف واحد', 'موظفان', '3 موظفين', '11 موظفًا', '100 موظف'])
  assert.deepEqual(said(TEXTS.en.fix), ['0 to fix', '1 to fix', '2 to fix', '3 to fix', '11 to fix', '100 to fix'])
  assert.deepEqual(said(TEXTS.ar.fix), ['0 ملاحظة', 'ملاحظة واحدة', 'ملاحظتان', '3 ملاحظات', '11 ملاحظة', '100 ملاحظة'])
  assert.deepEqual(said(TEXTS.en.asks), ['0 questions', '1 question', '2 questions', '3 questions', '11 questions', '100 questions'])
  assert.deepEqual(said(TEXTS.ar.asks), ['0 سؤال', 'سؤال واحد', 'سؤالان', '3 أسئلة', '11 سؤالًا', '100 سؤال'])
  assert.deepEqual([102, 103, 111, 1203].map(TEXTS.ar.people), ['102 موظف', '103 موظفين', '111 موظفًا', '1,203 موظفين'])
  assert.equal(TEXTS.en.down.print.p(1, 86, 54, true).replaceAll('\u00a0', ' '), '2 pages, front and back of 1 card, 86 × 54 mm, exact size.')
})

test('no text has a word, a sign or a digit that this page does not use', () => {
  const never = [/\bID card/i, /works? in (Outlook|Gmail|Apple)/i, /بطاقة هوية/, /[\u0660-\u0669]/, /\p{Extended_Pictographic}(?<!©)/u, /undefined|NaN|\[object/, /<\/?[a-z]/]
  for (const [lang, texts] of both) for (const [place, text] of texts) for (const form of never) assert.doesNotMatch(text, form, `${lang} ${place}`)
})

test('each side is written in its own language', () => {
  const names = /^(other|name2|otherLang|dir|about\.by|certP\.why(Start|Like)\.(ar|en))$/ // the other language, the second name, the name of a person, and the reason on a certificate, which is asked for in both languages
  for (const [place, text] of en) if (!names.test(place)) assert.doesNotMatch(text, /[\u0600-\u06ff]/, `en ${place}`)
  for (const [place, text] of ar) if (!names.test(place) && /\p{L}/u.test(text)) assert.match(text, /[\u0600-\u06ff]/, `ar ${place}`)
})

/** The signs are our own drawings. Whoever reads "woven" must read in the same place that they are inspired by Sadu weaving. */
test('"woven" and «بالسدو» never stand alone', () => {
  const places: [string, (keyof typeof TEXTS.en)[]][] = [['the ribbon', ['ribbon']], ['the window with the letters', ['letters']], ['the choice of the style', ['lookP']]]
  for (const [lang, word, near] of [['en', /\bwoven?\b|\bweav/i, /inspired by Sadu weaving/], ['ar', /السدو/, /مستوحاة من السدو/]] as const) {
    const texts = lang === 'en' ? en : ar, seen = new Set([...texts].filter(([, text]) => word.test(text)).map(([place]) => place.split('.')[0]!))
    assert.deepEqual([...seen].sort(), places.flatMap(([, groups]) => groups).sort(), `${lang}: a new place has to be looked at`)
    for (const [name, groups] of places) assert.ok([...texts].some(([place, text]) => groups.some(group => place.startsWith(group + '.')) && near.test(text)), `${lang}: ${name} does not say where the signs come from`)
  }
})
