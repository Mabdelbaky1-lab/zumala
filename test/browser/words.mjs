// Reads every word that this project shows, prints or hands out, and fails when one of them must not be there: a slogan of an
// official campaign, a name that only an official document may have, "woven" without "inspired by", or a number or an address
// that somebody could have.
//   npm run words
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import ts from 'typescript'
import { mainSheet, openList } from '../../src/lib/list.ts'
import { fold, withoutMarks } from '../../src/lib/text.ts'
import { openZip } from '../../src/lib/zip.ts'
import { openProof, putFile } from './open.mjs'
import { onStage } from './stage.mjs'
import { everyView } from './views.mjs'

const PROJECT = new URL('../../', import.meta.url)
/** One line more every year: official slogans of the national days. They belong to those who made them. */
const SLOGANS = [
  'وطني هويتي', 'دام عزك يا وطن', 'رؤية وطن', 'للمجد والعلياء', 'همة حتى القمة', 'هي لنا دار', 'نحلم ونحقق', 'عزنا بطبعنا',
  'يوم بدينا',
].map(fold)

const every = (pattern, text) => [...text.matchAll(pattern)].map(([found]) => found.trim())
/** text: one text. around: everything that stands in the same place, if we know the place. */
const RULES = {
  'the slogan of an official campaign': text => SLOGANS.filter(slogan => fold(text).includes(slogan)),
  'a name for an official document': text => every(/\b(ID|identity) cards?\b|بطاق(ة|ات) ال?هوية/gi, text),
  '"woven" without "inspired by" in the same place': (text, around) =>
    [
      [/\bwoven\b|\bsadu\b/gi, /inspired by Sadu weaving/i],
      [/سدو/g, /مستوحاة من السدو/],
    ].flatMap(([word, near]) => (around === undefined || near.test(around) ? [] : every(word, text))),
  'more than "inspired by"': text =>
    every(/\b(traditional|authentic|genuine|real|original) sadu\b|سدو (تقليدي|أصيل|حقيقي)|السدو (التقليدي|الأصيل|الحقيقي)/gi, text),
  'a number that somebody could have': text =>
    every(/(?:\+|\b00) ?966[\d -]{6,}|\b05\d[ -]?\d{3}[ -]?\d{4}\b/g, text).filter(number => !/^\+966 ?00/.test(number)),
  'an address that somebody could have': text =>
    every(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, text).filter(address => !/[@.]example\.com$/i.test(address)),
}
/** What is wrong with these texts, as "where: which rule: the words". */
const wrongIn = (where, texts) => texts.flatMap(({ text, around }) =>
  Object.entries(RULES).flatMap(([rule, find]) =>
    find(withoutMarks(text), around && withoutMarks(around)).map(words => `${where}: ${rule}: ${words}`)))
/** The test of this test: one text against each rule, in the same order. */
const MISTAKES = [
  'كل عام وأنتم بخير، ودام عزّك يا وطن', 'Staff ID card', 'اسم هدى بالسدو', 'Authentic Sadu, not only inspired by Sadu weaving',
  'Call +966 52 200 0967', 'huda@example.com.sa',
]

/** All texts in a file of code. Comments are not among them. */
function textsIn(code) {
  const found = []
  const look = node => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node)) found.push({ text: node.text })
    ts.forEachChild(node, look)
  }
  look(ts.createSourceFile('code.ts', code, ts.ScriptTarget.Latest))
  return found
}

/** Runs in a window: everything that can be read or heard there, also in the preview of the signature. */
const HERE = `(function all(root) {
  const names = ['aria-label', 'aria-description', 'alt', 'title', 'placeholder', 'content']
  const places = 'section, dialog, article, figure, fieldset, header, footer, nav, [role=dialog], [role=tabpanel], .old'
  return [...root.querySelectorAll('*')].filter(e => !e.closest('script, style')).flatMap(e => {
    const says = [...e.childNodes].some(node => node.nodeType === 3 && node.data.trim()) ? [e.textContent] : []
    const place = (e.closest(places) ?? e).textContent
    const texts = [...says, ...names.map(name => e.getAttribute(name)), e.value].filter(text => typeof text === 'string' && text.trim())
    return [...texts.map(text => ({ text, around: place + ' ' + text })), ...(e.contentDocument ? all(e.contentDocument) : [])]
  })
})(document)`

const wrong = [], count = {}
const check = (what, where, texts) => { count[what] = (count[what] ?? 0) + texts.length; wrong.push(...wrongIn(where, texts)) }

// ---- the texts in the program and the public papers
const files = (await readdir(new URL('src/', PROJECT), { recursive: true })).filter(name => name.endsWith('.ts') || name.endsWith('.js'))
/** The headings of other people's lists: the page reads these words, and never says them. */
const READ_ONLY = /\b(id|identity) card\b/g
for (const name of files) {
  check(
    'texts in the program',
    `src/${name}`,
    textsIn(await readFile(new URL(`src/${name}`, PROJECT), 'utf8')).filter(({ text }) => !/^\.{1,2}\//.test(text))
      .map(({ text }) => ({ text: name === 'lib/columns.ts' ? text.replace(READ_ONLY, '') : text })))
}
// The name on the start screen of a phone
const manifest = Object.values(JSON.parse(await readFile(new URL('public/manifest.webmanifest', PROJECT), 'utf8')))
check('texts in the program', 'public/manifest.webmanifest', manifest.filter(text => typeof text === 'string').map(text => ({ text })))
for (const name of (await readdir(PROJECT)).filter(name => name.endsWith('.md'))) {
  const sections = (await readFile(new URL(name, PROJECT), 'utf8')).split(/^(?=#)/m)
  check('texts in the READMEs', name, sections.flatMap(section => section.split(/\n{2,}/).map(text => ({ text, around: section }))))
}

await onStage(async ({ open, browser }) => {
  // ---- the page, in every state and in both languages
  for (const lang of ['ar', 'en']) {
    const page = await open({ lang })
    await everyView(page, async view => check('texts on the page', `the page in ${lang}, ${view}`, await page.run(HERE)))
    if (lang === 'ar') { // with a mistake against each rule on the same page, the same look finds every one of them
      const sections = MISTAKES.map(text => `<section>${text}</section>`).join('')
      await page.run(`document.body.insertAdjacentHTML('beforeend', ${JSON.stringify(sections)})`)
      assert.deepEqual(wrongIn('the page', await page.run(HERE)).map(line => line.split(': ')[1]), Object.keys(RULES))
    }
    await page.close()
  }

  // ---- every piece in every look, and every file that goes out
  const { page: office } = await openProof(browser)
  for (const { name, texts } of await office.run('proof.printed()')) {
    check('texts on finished pieces', name, texts.map(text => ({ text, around: texts.join('\n') })))
  }
  for (const lang of ['ar', 'en']) {
    const zip = openZip(new Uint8Array(Buffer.from((await office.run(`proof.everything(3, '${lang}')`)).zip, 'base64')))
    for (const name of zip.names) {
      check('texts in the files', name, [{ text: name, around: name }, ...(await textsOf(name, await zip.read(name), lang, browser))])
    }
  }
})

/** The words of a file as somebody reads it who opens it. Pictures and PDF files have none: their words are those of the pieces. */
async function textsOf(name, bytes, lang, browser) {
  const kind = name.split('.').at(-1), whole = file => { const text = new TextDecoder().decode(file); return [{ text, around: text }] }
  if (kind === 'png' || kind === 'pdf') return []
  if (kind === 'xlsx') {
    return (await mainSheet(await openList(bytes))).table.rows.map(row => ({ text: row.join(' '), around: row.join(' ') }))
  }
  if (kind === 'zumala') return whole(await openZip(bytes).read('project.json'))
  if (!kind.startsWith('htm')) return whole(bytes)
  const page = await browser.page(await putFile('words.html', bytes), { lang }), found = await page.run(HERE)
  await page.close()
  return found
}

console.log(Object.entries(count).map(([what, n]) => `${n.toLocaleString('en').padStart(7)} ${what}`).join('\n'))
assert.deepEqual(wrong, [])
console.log('None of them breaks a rule, and a mistake against each rule was found.')
