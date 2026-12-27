// The build: what it writes, and every mistake that has to stop it. Each stop is proven by making the mistake on purpose.
// Then the page itself: what is true of its finished files and of its code, whoever writes the next line of it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { runInNewContext, Script } from 'node:vm'
import { gzipSync } from 'node:zlib'
import { build, missingIn, type Files } from '../../tools/build.mjs'
import { newerIn } from '../browser/old.ts'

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
<noscript>{{en.noScript}} {{ar.noScript}}</noscript>
`,
  'src/first.js': `document.title = 'x'\n`,
  'src/sw.ts': `const all: string[] = FILES\nself.name = VERSION + all.length\n`,
  'src/app/main.ts': `import { TEXTS } from './texts.ts'\nimport { mountFrame } from './frame/index.ts'\nexport const page = Promise.resolve([TEXTS, mountFrame])\n`,
  'src/app/frame/index.ts': `/** A comment that nobody needs in the page. */\nimport { CODE as code } from '../links.ts'\nexport const mountFrame = (name: string) => [name, code, () => import(STAFF_FILE)]\n`,
  'src/app/frame/frame.css': `/* the frame */\n.f-row{color:red;filter:url(#pencil)}\n`,
  'src/app/base.css': `body{margin:0}\n`,
  'src/app/texts.ts': texts(
    `{ title: 'Zumala & co', noScript: 'Needs "JavaScript"', staff: { n: (n: number) => \`\${n} people\` } }`,
    `{ title: 'زملاء', noScript: 'تحتاج إلى جافاسكربت', staff: { n: (n: number) => \`\${n} موظفين\` } }`,
  ),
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
  'THIRD-PARTY.md': `${['One', 'Two', 'Three', 'Four'].map(font => `| ${font} | Copyright 2026 ${font} | [OFL.txt](fonts/OFL.txt) |`).join('\n')}\n\n> Copyright of the code\n`,
  'fonts/OFL-Readex-Pro.txt': 'SIL OPEN FONT LICENSE\n',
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
const built = (changes: Changes = {}, options: { test?: boolean; site?: string } = {}): Promise<Files> =>
  inProject(changes, root => build({ root, ...options }))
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
const withCode = (code: string): Changes => ({
  'src/app/desk/index.ts': `${code}\nexport const desk = 1\n`,
  'src/app/main.ts': `import { desk } from './desk/index.ts'\n${SMALL['src/app/main.ts']}export const more = desk\n`,
})

test('the build puts the page together, and the names of its files tell their content', async () => {
  const files = await built(), names = [...files.keys()].map(name => name.replace(/\.[\da-f]{10}\./, '.<print>.')).sort()
  assert.deepEqual(names, [
    'LICENSE', 'THIRD-PARTY.md', 'app.<print>.css', 'app.<print>.js', 'first.js', 'fonts/OFL-Readex-Pro.txt', 'fonts/OFL-Some.txt',
    'fonts/some.woff2', 'icon.svg', 'index.html', 'staff.<print>.js', 'sw.js',
  ])

  const page = textOf(files, /^index/)
  const app = textOf(files, /^app.*js$/)
  const style = textOf(files, /^app.*css$/)
  const worker = textOf(files, /^sw/)
  const staff = textOf(files, /^staff/)
  assert.match(page, /<title>Zumala &amp; co<\/title>/)
  assert.match(page, /<noscript>Needs &quot;JavaScript&quot; تحتاج إلى جافاسكربت<\/noscript>/)
  assert.doesNotMatch(page, /og:image|\{\{/, 'the lines for shared links need the full address of the page')
  assert.ok([...files.keys()].filter(name => name.startsWith('app.')).every(name => page.includes(`"${name}"`)))
  assert.doesNotMatch(app, /A comment/)
  assert.ok(app.includes(`'./${[...files.keys()].find(name => name.startsWith('staff'))}'`), 'the program knows the name of the staff file')
  assert.match(style, /url\(fonts\/some\.woff2\)[^]*body\{margin:0\}[^]*\.f-row\{color:red;/, 'fonts, then the ground, then the parts')
  assert.doesNotMatch(style, /the frame/)
  assert.ok(
    [...files.keys()].filter(name => name !== 'sw.js').every(name => worker.includes(`"${name}"`)),
    'the service worker keeps every file',
  )
  assert.match(staff, /export const parts[^]*main\{margin:0;\}[^]*export const fonts[^]*Some Face[^]*160 700[^]*U\+0600-06FF, U\+0750/)

  for (const code of [app, worker]) new Script(code) // throws when the browser could not read it
  const nameOf = (all: Files): string => [...all.keys()].find(name => name.endsWith('.css'))!
  assert.notEqual(nameOf(await built({ 'src/app/base.css': 'body{margin:1px}' })), nameOf(files))
  assert.notEqual(
    textOf(await built({ 'src/first.js': `document.title = 'y'\n` }), /^sw/),
    worker,
    'only a changed service worker makes a browser look for the new version, also of a file that keeps its name',
  )
})

test('only the page for tests lets a test jump to a state and use every file of the program', async () => {
  assert.doesNotMatch(textOf(await built(), /^app.*js$/), /window\.zumala/)
  const code = textOf(await built({}, { test: true }), /^app.*js$/)
  const window: { zumala?: { files: Record<string, { mountFrame(name: string): string[] }> } } = {}
  runInNewContext(code, { window })
  await new Promise(done => setTimeout(done))
  assert.equal(window.zumala?.files['src/app/frame/index.ts']?.mountFrame('x')[1], 'https://code.example/zumala')
})

test('a page that goes public has the lines for shared links, and everything that has to travel with it', async () => {
  const site = 'https://somebody.example/zumala/', all = { 'public/social.png': 'picture' }
  const files = await built(all, { site })
  assert.match(textOf(files, /^index/), /content="https:\/\/somebody\.example\/zumala\/social\.png"/)
  assert.doesNotMatch(
    textOf(files, /^sw/),
    /social\.png/,
    'the picture for shared links is never shown in the page, so nobody has to load it',
  )
  for (const name of ['LICENSE', 'THIRD-PARTY.md', 'public/social.png']) {
    await assert.rejects(built({ ...all, [name]: undefined }, { site }), new RegExp(name.replace('public/', '')))
  }
  await assert.rejects(built(all, { site: 'somebody.example' }), /SITE/)
})

test('the staff page carries the licences of what is inside, and the build stops when it could not', async () => {
  const staff = textOf(await built(), /^staff/)
  for (const part of ['MIT', 'One: Copyright 2026 One', 'Four: Copyright 2026 Four', 'Copyright of the code', 'SIL OPEN FONT LICENSE']) assert.ok(staff.includes(part), part)
  await stops({ 'THIRD-PARTY.md': 'Nothing is said here.' }, /THIRD-PARTY\.md/)
})

test('a text in one language only stops the build', async () => {
  const pair = (en: string, ar: string): Changes => ({
    'src/app/texts.ts': texts(
      `{ title: 'Zumala', noScript: 'a', staff: { ${en} } }`,
      `{ title: 'زملاء', noScript: 'أ', staff: { ${ar} } }`,
    ),
  })
  await built(pair(`save: 'Save', n: (n: number) => 'x'`, `save: 'حفظ', n: () => 'س'`))
  await stops(pair(`save: 'Save'`, ''), /staff\.save/, /Arabic/)
  await stops(pair('', `save: 'حفظ'`), /staff\.save/, /English/)
  await stops(pair(`save: 'Save'`, `save: ' '`), /staff\.save/, /Arabic/)
  await stops(pair(`save: 'Save'`, `save: () => 'حفظ'`), /staff\.save/)
  await stops(pair(`steps: ['One', 'Two']`, `steps: ['واحد']`), /staff\.steps\.1/, /Arabic/)
  await stops({ 'src/lib/say.ts': `export const SAY = { save: { ar: 'حفظ', en: '' } }` }, /src\/lib\/say\.ts/, /SAY\.save/, /English/)
  await stops({ 'src/lib/words.ts': `export const WORDS = [{ day: { en: 'Eid' } }]` }, /src\/lib\/words\.ts/, /WORDS\.0\.day/, /Arabic/)
})

test('an address of another site stops the build, wherever it stands', async () => {
  const wrong = 'https://cdn.example.org/x.js'
  for (const file of [
    'src/index.html', 'src/first.js', 'src/sw.ts', 'src/app/base.css', 'src/app/frame/frame.css', 'src/lib/everyone.css',
    'src/lib/everyone-page.ts', 'public/icon.svg',
  ]) {
    const line = file.endsWith('css')
      ? `a{background:url(${wrong})}\n`
      : file.endsWith('ts') || file.endsWith('js') ? `const far = '${wrong}'\n` : `<img src="${wrong}">`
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
  await stops(
    withCode(`import { mountDesk } from '../frame/index.ts'`),
    /src\/app\/desk\/index\.ts/,
    /mountDesk/,
    /src\/app\/frame\/index\.ts/,
  )
  await stops(
    { ...withCode(`import { page } from '../main.ts'\nconst x = page`) },
    /src\/app\/main\.ts/,
    /src\/app\/desk\/index\.ts/,
    /each other|circle/,
  )
  await stops(withCode(`export let count = 0`), /src\/app\/desk\/index\.ts/, /export let count/)
  await stops(withCode(`import * as all from '../links.ts'`), /src\/app\/desk\/index\.ts/, /import \* as all/)
  await stops(withCode(`const = 3`), /src\/app\/desk\/index\.ts/)
  await built(withCode(`import type { Gone } from './gone.ts'\nimport { CODE, type Other } from '../links.ts'\nconst x: Gone | Other = CODE`))
})

test('a place in index.html without a text stops the build', async () => {
  await stops({ 'src/index.html': SMALL['src/index.html']!.replace('en.title', 'en.titel') }, /en\.titel/, /index\.html/)
})

// ---- The page itself

const PROJECT = new URL('../../', import.meta.url)
/** Every file of a folder of the project, name → content without its comments. */
const read = (folder: string, form: RegExp): [string, string][] =>
  readdirSync(new URL(folder, PROJECT), { recursive: true }).filter(name => form.test(name)).sort()
  .map(name => [folder + name, readFileSync(new URL(folder + name, PROJECT), 'utf8').replace(/\/\*[^]*?\*\/|(?<=^|\s)\/\/ .*/gm, '')])
/** Looks for something in all these files, and proves with examples that it would be found. */
function nowhere(files: [string, string][], find: (code: string) => string[], examples: string[]): void {
  assert.ok(files.length)
  assert.deepEqual(files.flatMap(([name, code]) => find(code).map(found => `${name}: ${found}`)), [])
  for (const example of examples) assert.equal(find(example).length, 1, `${example} is not found`)
}
const matching = (form: RegExp) => (code: string): string[] => code.match(form) ?? []

test('the page begins with the rule that forbids it every connection', async () => {
  const page = textOf(await build(), /^index/), [, first] = /<head>\s*(<[^>]+>)/.exec(page)!
  assert.equal(
    first,
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self'; connect-src 'none'; worker-src 'self'; manifest-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'none'">`,
  )
  assert.ok(page.indexOf('<meta charset="utf-8">') < 1000, 'browsers look for it in the first 1024 bytes only')
  assert.doesNotMatch(
    page,
    /<script(?![^>]*src=)|<style|\son\w+=/,
    'the rule would stop a script and a style that stand in the page itself',
  )
})

test('every font file is asked for only when one of its letters is on the page', () => {
  /** What is wrong with a list of ranges. The browser drops the whole list when one range ends before it begins, and says nothing. */
  const wrongIn = (ranges: string): string[] => ranges.split(',').map(range => range.trim()).filter(range => {
    const [, from, to] = /^U\+([\dA-F]{4,5})(?:-([\dA-F]{4,5}))?$/.exec(range) ?? []
    return !from || parseInt(to ?? from, 16) < parseInt(from, 16)
  })
  assert.deepEqual(wrongIn('U+0600-06FF, U+0750, U+10EC9-10EE, 600-6FF'), ['U+10EC9-10EE', '600-6FF'])
  const faces = read('fonts/', /^fonts\.css$/)[0]![1].match(/@font-face\{[^}]+\}/g)!
  assert.equal(faces.length, 10)
  for (const face of faces) assert.deepEqual(wrongIn(/unicode-range:([^;}]+)/.exec(face)![1]!), [], /url\([^)]+\)/.exec(face)![0])
})

test('the first visit is small', async () => {
  const files = await build()
  const names = ['index.html', ...[...textOf(files, /^index/).matchAll(/ (?:href|src)="([^"#:]+)"/g)].map(([, name]) => name!)]
  const fonts = names.filter(name => name.endsWith('.woff2'))
  const size = (names: string[], sizeOf: (content: Buffer) => number): number =>
    names.reduce((sum, name) => sum + sizeOf(files.get(name)!), 0)
  assert.deepEqual(fonts, ['readex-arabic', 'readex-latin', 'alyamama-arabic', 'alyamama-latin'].map(name => `fonts/${name}.woff2`))
  assert.equal(size(fonts, content => content.length), 111_412)
  const all = size(names, content => gzipSync(content).length) / 1024
  assert.ok(all < 420, `${all.toFixed()} KB`)
  assert.ok(!names.some(name => name.startsWith('staff')), 'the file for the staff page comes with the first download')
})

test('the same files again, byte by byte, wherever the project lies', async () => {
  const print = (files: Files): string[] => [...files].map(([name, content]) => `${name} ${content.toString('base64')}`)
  const first = print(await build())
  const same = (files: Files): void => assert.ok(print(files).every((file, i) => file === first[i]) && files.size === first.length)
  same(await build())
  const folder = mkdtempSync(join(tmpdir(), 'zumala copy '))
  try {
    for (const name of readdirSync(PROJECT))
      if (/^(src|fonts|public|LICENSE|THIRD-PARTY\.md)$/.test(name)) cpSync(new URL(name, PROJECT), join(folder, name), { recursive: true })
    same(await build({ root: pathToFileURL(folder + '/') }))
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})

test('no line of the page asks anybody for anything', () => {
  const asks = /\b(?:fetch|importScripts)\(|\b(?:XMLHttpRequest|WebSocket|WebTransport|EventSource|RTCPeerConnection|sendBeacon)\b/g
  nowhere(
    [...read('src/lib/', /\.(ts|css)$/), ...read('src/app/', /\.(ts|css)$/), ...read('src/', /^first\.js$/)],
    matching(asks),
    [
      'await fetch(url)', 'new XMLHttpRequest()', 'new WebSocket(url)', 'new EventSource(url)', 'navigator.sendBeacon(url)',
      'new RTCPeerConnection()',
    ],
  )
  assert.deepEqual(
    read('src/', /^sw\.ts$/).flatMap(([, code]) => code.match(/.*\bfetch\(.*/g)!.map(line => line.trim())),
    ['return await caches.match(wanted, { ...ANY, cacheName: NOW }) ?? await caches.match(wanted, ANY) ?? fetch(request)'],
    'only the service worker fetches, and only what the page itself asks for',
  )
})

test('a style that names a side has the other side for the other direction', () => {
  /** The whole width, the middle, and the edges of a phone, which do not turn with the language. */
  const both = /\bleft: (?:0; width: 100%|50%)|\bpadding-(?:left|right): env\([\w-]+\)/g, other = { left: 'right', right: 'left' }
  /** The names of the rules whose Arabic page would not be the mirror image of the English one. */
  const crooked = (css: string): string[] => {
    const rules = [...css.replace(/\/\*[^]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .map(([, name, rule]) => ({ name: name!.trim(), rule: rule! }))
    const sidesOf = (name: string) => rules
      .filter(rule => rule.name === name)
      .flatMap(({ rule }) => rule.replace(both, '').match(/\b(?:left|right)\b/g) ?? []) as (keyof typeof other)[]
    const partner = (name: string) => (name.startsWith('[dir=rtl] ') ? name.slice('[dir=rtl] '.length) : `[dir=rtl] ${name}`)
    return [...new Set(rules.map(({ name }) => name))]
      .filter(name => String(sidesOf(name).map(side => other[side])) !== String(sidesOf(partner(name))))
  }
  const styles = [...read('src/app/', /\.css$/), ...read('src/lib/', /\.css$/)]
  nowhere(styles, crooked, [
    '.row { margin-left: auto }',
    '@media (min-width: 700px) { .row { float: right } }',
    '[dir=rtl] .row { padding: 0; left: 4px }',
    '.row { border-right: 0 } .row { color: red }',
  ])
  assert.deepEqual(
    crooked('.row { background-position: right 8px center } [dir=rtl] .row { background-position: left 8px center } .circle { left: 50% }'),
    [],
  )
})

test('nothing asks for a browser that is newer than Chrome 110, Firefox 115 and Safari 16.4', () => {
  nowhere(
    [...read('src/app/', /\.ts$/), ...read('src/', /^sw\.ts$/)],
    newerIn,
    [
      'Map.groupBy(people, by)', 'new Set(a).union(b)', 'found.values().map(name)', 'text.matchAll(form).map(name)',
      'row.checkVisibility()', 'URL.canParse(text)', 'requestIdleCallback(check)',
    ],
  )
  assert.deepEqual(
    newerIn('people.map(name).filter(Boolean).find(isHuda), Object.values(all).map(name), [...found.values()].map(name)'),
    [],
    'lists could do this always',
  )

  const modern = /:(?:has|dir|popover-open)\b|\b(?:color-mix|light-dark|anchor)\(|@(?:starting-style|scope|position-try)|\bsubgrid\b|&[ :.[]/g
  const nested = /\{[^{}]*\{/
  const styles = [...read('src/app/', /\.css$/), ...read('src/lib/', /\.css$/)]
  nowhere(styles, matching(modern), [
    '.row:has(.on) {', 'color: color-mix(in srgb, red, blue)', '.row { &:hover {', '.i:dir(rtl) {', 'color: light-dark(#000, #fff)',
  ])
  /** A rule in a rule. Only @media and its like may hold others. */
  const inside = (css: string): string[] => {
    const bare = css.replace(/@(?:media|supports|keyframes)[^{]*\{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/g, '$1')
    return nested.exec(bare)?.slice(0, 1) ?? []
  }
  nowhere(styles, inside, ['.row { color: red; .name { color: blue } }', '@media (width > 1px) { .row { .name { color: blue } } }'])
  assert.deepEqual(inside('@media (width > 1px) { .row { color: red } .name { color: blue } } .row { color: red }'), [])
})
