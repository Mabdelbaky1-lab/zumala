// The words of the screens: both languages say the same things, every number is said the right way, and nothing stands there that this page
// does not say.
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import ts from 'typescript'
import { TEXTS } from '../../src/app/texts.ts'
import { changedIn, FIELD_NAMES, FILE_NAMES, partName, type Lang } from '../../src/lib/index.ts'
import { EVERYONE } from '../../src/lib/say.ts'
import { NUMBERS, textsOf } from './every-text.ts'

const en = new Map(textsOf(TEXTS.en)), ar = new Map(textsOf(TEXTS.ar)), both: [Lang, Map<string, string>][] = [['en', en], ['ar', ar]]

test('both languages have the same texts, and none of them is empty', () => {
  assert.deepEqual([...ar.keys()], [...en.keys()])
  assert.ok(en.size > 700, `${en.size} texts`)
  for (const [lang, texts] of both) for (const [place, text] of texts) assert.ok(text.trim(), `${lang} ${place} is empty`)
})

test('numbers are said the way both languages say them', () => {
  const said = (say: (n: number) => string): string[] => NUMBERS.map(say)
  assert.deepEqual(said(TEXTS.en.people), ['0 people', '1 person', '2 people', '3 people', '11 people', '100 people'])
  assert.deepEqual(said(TEXTS.ar.people), ['0 موظف', 'موظف واحد', 'موظفان', '3 موظفين', '11 موظفًا', '100 موظف'])
  assert.deepEqual(said(TEXTS.en.toFix), ['0 to fix', '1 to fix', '2 to fix', '3 to fix', '11 to fix', '100 to fix'])
  assert.deepEqual(said(TEXTS.ar.toFix), ['0 ملاحظة', 'ملاحظة واحدة', 'ملاحظتان', '3 ملاحظات', '11 ملاحظة', '100 ملاحظة'])
  assert.deepEqual(said(TEXTS.en.questions), ['0 questions', '1 question', '2 questions', '3 questions', '11 questions', '100 questions'])
  assert.deepEqual(said(TEXTS.ar.questions), ['0 سؤال', 'سؤال واحد', 'سؤالان', '3 أسئلة', '11 سؤالًا', '100 سؤال'])
  assert.deepEqual([102, 103, 111, 1203].map(TEXTS.ar.people), ['102 موظف', '103 موظفين', '111 موظفًا', '1,203 موظفين'])
  assert.deepEqual([1, 2, 3].map(n => TEXTS.ar.photos.matched(n, 30)), [
    'تم ربط صورة واحدة من أصل 30 بصاحبها من اسم الملف',
    'تم ربط صورتين من أصل 30 بصاحبيهما من اسم الملف',
    'تم ربط 3 صور من أصل 30 بأصحابها من اسم الملف',
  ])
  const { p } = TEXTS.en.sheets.handout.cards
  assert.equal(p(1, 86, 54, true).replaceAll('\u00a0', ' '), '2 pages, front and back of 1 card, 86 × 54 mm, exact size.')
})

test('what can be chosen has a word, and the page, the staff page and the names of files say the same', () => {
  for (const lang of ['ar', 'en'] as const) {
    const { look, card, greeting } = TEXTS[lang].slips
    assert.deepEqual(Object.keys(look.styles), ['weave', 'axis', 'letter', 'awning', 'lines', 'band', 'quiet'])
    assert.deepEqual(Object.keys(look.notes), Object.keys(look.styles), 'one sentence for each style')
    assert.deepEqual([Object.keys(card.formats), Object.keys(card.codes)], [['upright', 'wide'], ['none', 'web', 'contact']])
    assert.deepEqual([Object.keys(greeting.shapes), Object.keys(greeting.kinds)], [['square', 'chat', 'upright'], ['usual', 'hand', 'kufi']])
    for (const shape of ['square', 'chat', 'upright'] as const) assert.equal(EVERYONE[shape][lang], greeting.shapes[shape])
    assert.equal(EVERYONE.allShapesNote[lang], greeting.shapeNote)
    assert.ok(card.size(54, 86).endsWith(card.formats.upright.toLowerCase()) && card.size(86, 54).endsWith(card.formats.wide.toLowerCase()))
    assert.equal(FILE_NAMES[lang].chat, greeting.shapes.chat.toLowerCase())
    assert.equal(partName('code', lang), lang === 'en' ? card.code : 'رمز المسح')
  }
})

/** Whatever stands in one of these places is shown or read out. */
const SHOWS = /^(after|append|before|fill|h|note|prepend|replaceChildren|replaceWith|say|sheet)$/
const SPEAKS = /^(aria-(description|label|valuetext)|ariaLabel|alt|innerText|label|placeholder|textContent|title)$/
const KEYS = /^(Backspace|Delete|End|Enter|Escape|Home|Tab)$/

/**
 * The words for people in a file of code: Arabic anywhere, a word with a capital letter anywhere, and every word in a place that is shown.
 */
function wordsIn(code: string): string[] {
  const found = new Set<string>(), keep = (texts: string[]) => texts.filter(text => /\p{L}{2}/u.test(text)).forEach(text => found.add(text))
  const isText = (node: ts.Node): node is ts.LiteralLikeNode =>
    ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node)
  // Both sides of a choice, and the pieces of a template. What another function gives back is looked at where that function stands.
  const strings = (node: ts.Node): string[] => {
    if (isText(node)) return [node.text]
    if (ts.isTemplateExpression(node))
      return [node.head.text, ...node.templateSpans.flatMap(span => [...strings(span.expression), span.literal.text])]
    if (ts.isConditionalExpression(node)) return [node.whenTrue, node.whenFalse].flatMap(strings)
    if (ts.isBinaryExpression(node))
      return /^(\+|&&|\|\||\?\?)$/.test(node.operatorToken.getText()) ? [node.left, node.right].flatMap(strings) : []
    if (ts.isArrayLiteralExpression(node)) return node.elements.flatMap(strings)
    return ts.isParenthesizedExpression(node) || ts.isSpreadElement(node) ? strings(node.expression) : []
  }
  const look = (node: ts.Node): void => {
    if (ts.isNewExpression(node) && node.expression.getText() === 'Error') return // for whoever reads the console
    if (ts.isCallExpression(node)) {
      const name = node.expression.getText().split('.').at(-1)!
      if (SHOWS.test(name)) keep(node.arguments.slice(name === 'h' ? 1 : 0).flatMap(strings))
    }
    if (ts.isPropertyAssignment(node) && SPEAKS.test(node.name.getText().replaceAll("'", ''))) keep(strings(node.initializer))
    if (ts.isBinaryExpression(node) && ts.isPropertyAccessExpression(node.left) && SPEAKS.test(node.left.name.text))
      keep(strings(node.right))
    if (isText(node) && !KEYS.test(node.text) && /[\u0600-\u06ff]|^\p{Lu}\p{Ll}+(?![\p{L}\d])/u.test(node.text)) keep([node.text])
    ts.forEachChild(node, look)
  }
  look(ts.createSourceFile('screen.ts', code, ts.ScriptTarget.Latest, true))
  return [...found]
}

test('no screen has words of its own, because they would stand there in one language only', () => {
  for (const [code, ...words] of [
    [`h('button', { class: 'd-main', onclick() { store.show({ place: 'list' }) } }, icon('list'), 'go on')`, 'go on'],
    [`h('p', {}, "Go on")`, 'Go on'],
    ['h("p", {}, `${count} people`)', ' people'],
    [`fill(place, isOne ? 'he is' : 'they are', found && ('found ' + name))`, 'he is', 'they are', 'found '],
    [`h('button', { 'aria-label': 'close', title: \`next \${name}\` })`, 'close', 'next '],
    [`place.textContent = 'nothing yet'`, 'nothing yet'],
    [`note(said, { label: 'undo', act })`, 'undo'],
    [`const button = (label: string) => h('button', {}, label), save = button('Save')`, 'Save'],
    [`const label = 'حفظ'`, 'حفظ'],
  ] as const) assert.deepEqual(wordsIn(code), words, code)
  for (const code of [
    `h('td', { class: 'd-cell is-open', dir: 'ltr' }, words().save, ' · ', ltr('A4'))`,
    `if (event.key === 'Enter' || ['ArrowDown', 'Escape'].includes(event.key)) store.show({ place: 'list' })`,
    `if (!list) throw new Error('The list is not there')`,
    `// «هدى» and Huda may stand in a comment\nsign('M8.5 7h7a1.5 1.5')`,
  ]) assert.deepEqual(wordsIn(code), [], code)
  const folder = new URL('../../src/app/', import.meta.url)
  for (const name of readdirSync(folder, { recursive: true }).filter(name => name.endsWith('.ts') && name !== 'texts.ts')) {
    assert.deepEqual(
      wordsIn(readFileSync(new URL(name, folder), 'utf8')),
      [],
      `${name}: words for people stand in texts.ts, in both languages`,
    )
  }
})

test('no text has a word, a sign or a digit that this page does not use', () => {
  const never = [
    /\bID card/i, /works? in (Outlook|Gmail|Apple)/i, /بطاقة هوية/, /[\u0660-\u0669]/, /\p{Extended_Pictographic}(?<!©)/u,
    /undefined|NaN|\[object/, /<\/?[a-z]/,
  ]
  for (const [lang, texts] of both)
    for (const [place, text] of texts) for (const form of never) assert.doesNotMatch(text, form, `${lang} ${place}`)
})

test('the page and the library call one thing by one name', () => {
  for (const lang of ['ar', 'en'] as const) {
    const { columns: { kinds }, slips: { card } } = TEXTS[lang], name = (id: string) => partName(id, lang)
    for (const kind of ['title', 'dept', 'number', 'mobile', 'ext'] as const) assert.equal(name(kind), kinds[kind])
    for (const field of ['deptAr', 'deptEn'] as const) assert.ok(FIELD_NAMES[field][lang].startsWith(kinds.dept), FIELD_NAMES[field][lang])
    assert.ok(card.backItems.includes(name('officePhone')), name('officePhone'))
    assert.equal(name('poster'), FILE_NAMES[lang].poster)
    assert.ok(changedIn(['deptAr'])[lang].includes(kinds.dept.replace('ال', '').toLowerCase()), changedIn(['deptAr'])[lang])
  }
})

test('the page names the version that package.json names', () => {
  const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string }
  const short = version.split('.').slice(0, 2).join('.')
  assert.deepEqual([TEXTS.en.sheets.about.version, TEXTS.ar.sheets.about.version], [`Version ${short}`, `الإصدار ${short}`])
})

test('each side is written in its own language', () => {
  // The other language, the second name, the name of a person, and the reason on a certificate, which is asked for in both languages.
  const names = /^(other|otherName|otherLang|dir|sheets\.about\.by|slips\.certificate\.reason(Start|Like)\.(ar|en))$/
  for (const [place, text] of en) if (!names.test(place)) assert.doesNotMatch(text, /[\u0600-\u06ff]/, `en ${place}`)
  for (const [place, text] of ar) if (!names.test(place) && /\p{L}/u.test(text)) assert.match(text, /[\u0600-\u06ff]/, `ar ${place}`)
})

/** The signs are our own drawings. Whoever reads "woven" must read in the same place that they are inspired by Sadu weaving. */
test('"woven" and «بالسدو» never stand alone', () => {
  const places = { ribbon: 'the ribbon', 'sheets.letters': 'the window with the letters', 'slips.look': 'the choice of the style' }
  for (const [texts, word, near] of [[en, /\bwoven?\b|\bweav/i, /inspired by Sadu weaving/], [ar, /السدو/, /مستوحاة من السدو/]] as const) {
    const placesWith = (form: RegExp) =>
      new Set([...texts].filter(([, text]) => form.test(text)).map(([place]) => /^((slips|sheets)\.)?\w+/.exec(place)![0]))
    assert.deepEqual([...placesWith(word)].sort(), Object.keys(places).sort(), 'a new place has to be looked at')
    const saysWhere = placesWith(near)
    for (const [group, name] of Object.entries(places)) assert.ok(saysWhere.has(group), `${name} does not say where the signs come from`)
  }
})
