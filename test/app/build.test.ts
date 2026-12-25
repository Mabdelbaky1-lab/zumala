// The build: what it writes, and every mistake that has to stop it. Each stop is proven by making the mistake on purpose.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { runInNewContext, Script } from 'node:vm'
import { build, missingIn, type Files } from '../../tools/build.mjs'

const texts = (en: string, ar: string): string => `const T = { en: ${en}, ar: ${ar} }\nexport const TEXTS = T\n`

/** A whole project in a few lines. Each test puts one mistake into it. */
const SMALL: Record<string, string> = {
  'src/index.html': `<!DOCTYPE html>
<html lang="en">
<head>
<title>{{en.title}}</title>
<meta property="og:image" content="{{site}}social.png">
<link rel="icon" href="icon.svg">
<link rel="stylesheet" href="{{file.style}}">
<script src="first.js"></script>
<script defer src="{{file.app}}"></script>
</head>
<noscript>{{en.more.noScript}} {{ar.more.noScript}}</noscript>
`,
  'src/first.js': `document.title = 'x'\n`,
  'src/sw.ts': `const all: string[] = FILES\nself.name = VERSION + all.length\n`,
  'src/app/main.ts': `import { TEXTS } from './texts.ts'\nimport { mountFrame } from './frame/index.ts'\nexport const page = Promise.resolve([TEXTS, mountFrame])\n`,
  'src/app/frame/index.ts': `/** A comment that nobody needs in the page. */\nimport { CODE as code } from '../links.ts'\nexport const mountFrame = (name: string) => [name, code, () => import(STAFF_FILE)]\n`,
  'src/app/frame/frame.css': `/* the frame */\n.f-row{color:red;filter:url(#pencil)}\n`,
  'src/app/base.css': `body{margin:0}\n`,
  'src/app/texts.ts': texts(`{ title: 'Zumala & co', more: { noScript: 'Needs "JavaScript"', n: (n: number) => \`\${n} people\` } }`, `{ title: 'زملاء', more: { noScript: 'تحتاج إلى جافاسكربت', n: (n: number) => \`\${n} موظفين\` } }`),
  'src/app/links.ts': `export const CODE = 'https://code.example/zumala'\n`,
  'src/lib/say.ts': `export const SAY = { save: { ar: 'حفظ', en: 'Save' }, many: (n: number) => ({ ar: \`\${n}\`, en: \`\${n}\` }) }\n`,
  'src/lib/words.ts': `export const WORDS = [{ ar: 'شكرًا', en: 'Thank you' }]\n`,
  'src/lib/everyone-page.ts': `const space = 'http://www.w3.org/2000/svg'\ndocument.title = space\n`,
  'src/lib/everyone.css': `main{\n  margin:0;\n}\n`,
  'fonts/fonts.css': `@font-face{font-family:'Some Face';font-weight:160 700;src:url(some.woff2) format('woff2');unicode-range: U+0600-06FF, U+0750}\n`,
  'fonts/some.woff2': 'letters',
  'fonts/OFL-Some.txt': 'https://scripts.example/OFL',
  'public/icon.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>',
  'LICENSE': 'MIT',
}
type Changes = Record<string, string | undefined>

async function inProject<Result>(changes: Changes, act: (root: URL) => Promise<Result>): Promise<Result> {
  const folder = mkdtempSync(join(tmpdir(), 'zumala-build-')), root = pathToFileURL(folder + '/')
  try {
    for (const [name, text] of Object.entries({ ...SMALL, ...changes })) {
      if (text === undefined) continue
      mkdirSync(new URL('.', new URL(name, root)), { recursive: true })
      writeFileSync(new URL(name, root), text)
    }
    return await act(root)
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}
const built = (changes: Changes = {}, options: { test?: boolean; site?: string } = {}): Promise<Files> => inProject(changes, root => build({ root, ...options }))
const textOf = (files: Files, form: RegExp): string => {
  const names = [...files.keys()].filter(name => form.test(name))
  assert.equal(names.length, 1, `one file ${form} among ${[...files.keys()].join(', ')}`)
  return new TextDecoder().decode(files.get(names[0]!))
}
/** The build has to fail, and its message has to say all of this. */
async function stops(changes: Changes, ...forms: RegExp[]): Promise<void> {
  const error = await built(changes).then(() => undefined, (error: Error) => error)
  assert.ok(error, `the build has to stop for ${Object.keys(changes).join(', ')}: ${forms.join(' ')}`)
  for (const form of forms) assert.match(error.message, form)
}
/** A small project with one more file in the program. */
const withCode = (code: string): Changes => ({ 'src/app/desk/index.ts': `${code}\nexport const desk = 1\n`, 'src/app/main.ts': `import { desk } from './desk/index.ts'\n${SMALL['src/app/main.ts']}export const more = desk\n` })

test('the build puts the page together, and the names of its files tell their content', async () => {
  const files = await built(), names = [...files.keys()].map(name => name.replace(/\.[\da-f]{10}\./, '.<print>.'))
  assert.deepEqual(names, ['LICENSE', 'app.<print>.css', 'app.<print>.js', 'first.js', 'fonts/OFL-Some.txt', 'fonts/some.woff2', 'icon.svg', 'index.html', 'staff.<print>.js', 'sw.js'])

  const page = textOf(files, /^index/), app = textOf(files, /^app.*js$/), style = textOf(files, /^app.*css$/), worker = textOf(files, /^sw/), staff = textOf(files, /^staff/)
  assert.match(page, /<title>Zumala &amp; co<\/title>/)
  assert.match(page, /<noscript>Needs &quot;JavaScript&quot; تحتاج إلى جافاسكربت<\/noscript>/)
  assert.doesNotMatch(page, /og:image|\{\{/, 'the lines for shared links need the full address of the page')
  assert.ok([...files.keys()].filter(name => name.startsWith('app.')).every(name => page.includes(`"${name}"`)))
  assert.doesNotMatch(app, /A comment/)
  assert.ok(app.includes(`'./${[...files.keys()].find(name => name.startsWith('staff'))}'`), 'the program knows the name of the staff file')
  assert.match(style, /url\(fonts\/some\.woff2\)[^]*body\{margin:0\}[^]*\.f-row\{color:red;/, 'fonts, then the ground, then the parts')
  assert.doesNotMatch(style, /the frame/)
  assert.ok([...files.keys()].filter(name => name !== 'sw.js').every(name => worker.includes(`"${name}"`)), 'the service worker keeps every file')
  assert.match(staff, /export const parts[^]*main\{margin:0;\}[^]*export const fonts[^]*Some Face[^]*160 700[^]*U\+0600-06FF, U\+0750/)

  for (const code of [app, worker]) new Script(code) // throws when the browser could not read it
  const nameOf = (all: Files): string => [...all.keys()].find(name => name.endsWith('.css'))!
  assert.notEqual(nameOf(await built({ 'src/app/base.css': 'body{margin:1px}' })), nameOf(files))
  assert.notEqual(textOf(await built({ 'src/first.js': `document.title = 'y'\n` }), /^sw/), worker, 'only a changed service worker makes a browser look for the new version, also of a file that keeps its name')
})

test('only the page for tests lets a test jump to a state and use every file of the program', async () => {
  assert.doesNotMatch(textOf(await built(), /^app.*js$/), /window\.zumala/)
  const code = textOf(await built({}, { test: true }), /^app.*js$/), window: { zumala?: { files: Record<string, { mountFrame(name: string): string[] }> } } = {}
  runInNewContext(code, { window })
  await new Promise(done => setTimeout(done))
  assert.equal(window.zumala?.files['src/app/frame/index.ts']?.mountFrame('x')[1], 'https://code.example/zumala')
})

test('a page that goes public has the lines for shared links, and everything that has to travel with it', async () => {
  const site = 'https://somebody.example/zumala/', all = { 'THIRD-PARTY.md': 'fonts', 'public/social.png': 'picture' }
  const files = await built(all, { site })
  assert.match(textOf(files, /^index/), /content="https:\/\/somebody\.example\/zumala\/social\.png"/)
  assert.doesNotMatch(textOf(files, /^sw/), /social\.png/, 'the picture for shared links is never shown in the page, so nobody has to load it')
  for (const name of ['LICENSE', 'THIRD-PARTY.md', 'public/social.png']) {
    await assert.rejects(built({ ...all, [name]: undefined }, { site }), new RegExp(name.replace('public/', '')))
  }
  await assert.rejects(built(all, { site: 'somebody.example' }), /SITE/)
})

test('a text in one language only stops the build', async () => {
  const pair = (en: string, ar: string): Changes => ({ 'src/app/texts.ts': texts(`{ title: 'Zumala', more: { noScript: 'a', ${en} } }`, `{ title: 'زملاء', more: { noScript: 'أ', ${ar} } }`) })
  await built(pair(`save: 'Save', n: (n: number) => 'x'`, `save: 'حفظ', n: () => 'س'`))
  await stops(pair(`save: 'Save'`, ''), /more\.save/, /Arabic/)
  await stops(pair('', `save: 'حفظ'`), /more\.save/, /English/)
  await stops(pair(`save: 'Save'`, `save: ' '`), /more\.save/, /Arabic/)
  await stops(pair(`save: 'Save'`, `save: () => 'حفظ'`), /more\.save/)
  await stops(pair(`steps: ['One', 'Two']`, `steps: ['واحد']`), /more\.steps\.1/, /Arabic/)
  await stops({ 'src/lib/say.ts': `export const SAY = { save: { ar: 'حفظ', en: '' } }` }, /src\/lib\/say\.ts/, /SAY\.save/, /English/)
  await stops({ 'src/lib/words.ts': `export const WORDS = [{ day: { en: 'Eid' } }]` }, /src\/lib\/words\.ts/, /WORDS\.0\.day/, /Arabic/)
  // Words in the code itself, where only one language can stand
  await stops(withCode(`const box = h('button', { class: 'd-main' }, 'Save it')`), /src\/app\/desk\/index\.ts/, /Save it/)
  await stops(withCode(`const box = h('button', { 'aria-label': 'Close' })`), /src\/app\/desk\/index\.ts/, /Close/)
  await stops(withCode(`const label = 'حفظ'`), /src\/app\/desk\/index\.ts/, /حفظ/)
  await built(withCode(`// «هدى» may stand in a comment\nconst box = h('td', { class: 'd-cell', dir: 'ltr' }, words().save, ' · ')`))
})

test('an address of another site stops the build, wherever it stands', async () => {
  const wrong = 'https://cdn.example.org/x.js'
  for (const file of ['src/index.html', 'src/first.js', 'src/sw.ts', 'src/app/base.css', 'src/app/frame/frame.css', 'src/lib/everyone.css', 'src/lib/everyone-page.ts', 'public/icon.svg']) {
    const line = file.endsWith('css') ? `a{background:url(${wrong})}\n` : file.endsWith('ts') || file.endsWith('js') ? `const far = '${wrong}'\n` : `<img src="${wrong}">`
    await stops({ [file]: SMALL[file] + line }, /https:\/\/cdn\.example\.org/, new RegExp(file))
  }
  await stops(withCode(`const far = '//cdn.example.org/x.js'`), /\/\/cdn\.example\.org/, /desk\/index\.ts/)
  await stops({ 'src/app/base.css': `@import url(//cdn.example.org/x.css);` }, /\/\/cdn\.example\.org/, /base\.css/)
  await built(withCode(`const whole = (value: string) => 'https://' + value`))
})

test('a file that is missing stops the build', async () => {
  await stops({ 'public/icon.svg': undefined }, /icon\.svg/, /index\.html/)
  await stops({ 'fonts/some.woff2': undefined }, /some\.woff2/)
  await stops({ 'src/app/base.css': `a{background:url(gone.png)}` }, /gone\.png/, /css/)
  await stops({ 'public/manifest.webmanifest': `{"icons":[{"src":"gone-192.png"}]}` }, /gone-192\.png/, /manifest/)
  await stops({ ...withCode(`const late = () => import('./gone.js')`) }, /gone\.js/, /app\.[\da-f]+\.js/)
})

test('the list of the service worker and the folder are compared both ways', async () => {
  const files = await built(), worker = textOf(files, /^sw/), put = (text: string): Files => new Map(files).set('sw.js', Buffer.from(text))
  assert.deepEqual(missingIn(files), [])
  assert.match(missingIn(put(worker.replace('"first.js",', ''))).join(), /first\.js is missing from the list of the service worker/)
  assert.match(missingIn(put(worker.replace('"first.js"', '"first.js","ghost.js"'))).join(), /ghost\.js/)
  const without = new Map(files)
  without.delete('fonts/OFL-Some.txt')
  assert.match(missingIn(without).join(), /OFL-Some\.txt/)
})

test('a mistake in an import says which file and which name', async () => {
  await stops(withCode(`import { a } from './gone.ts'`), /src\/app\/desk\/index\.ts/, /src\/app\/desk\/gone\.ts/)
  await stops(withCode(`import { mountDesk } from '../frame/index.ts'`), /src\/app\/desk\/index\.ts/, /mountDesk/, /src\/app\/frame\/index\.ts/)
  await stops({ ...withCode(`import { page } from '../main.ts'\nconst x = page`) }, /src\/app\/main\.ts/, /src\/app\/desk\/index\.ts/, /each other|circle/)
  await stops(withCode(`export let count = 0`), /src\/app\/desk\/index\.ts/, /export let count/)
  await stops(withCode(`import * as all from '../links.ts'`), /src\/app\/desk\/index\.ts/, /import \* as all/)
  await stops(withCode(`const = 3`), /src\/app\/desk\/index\.ts/)
  await built(withCode(`import type { Gone } from './gone.ts'\nimport { CODE, type Other } from '../links.ts'\nconst x: Gone | Other = CODE`))
})

test('a place in index.html without a text stops the build', async () => {
  await stops({ 'src/index.html': SMALL['src/index.html']!.replace('en.title', 'en.titel') }, /en\.titel/, /index\.html/)
})
