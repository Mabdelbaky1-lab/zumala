// Builds the page with Node alone.
//   npm run build                        writes dist/, which goes public as it is
//   node tools/build.mjs --test          writes dist-test/, the same page with window.zumala: the store, the parts, and every file of the program
//   SITE=https://… npm run build         with the lines for shared links, which need the full address of the page
// It stops for a text in one language only, for an address of another site, and for a file that is named or kept for offline work and is not there.
import { createHash } from 'node:crypto'
import { glob, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runInThisContext } from 'node:vm'
import { gzipSync } from 'node:zlib'
import { bundle } from './bundle.mjs'

const PROJECT = new URL('../', import.meta.url)
const inFunction = (code, before = '') => `(() => {\n'use strict'\n${before}${code}\n})()`
const inScriptTag = code => code.replaceAll('</script', '<\\/script')
const printOf = content => createHash('sha256').update(content).digest('hex').slice(0, 10)
const withoutComments = css => css.replace(/\/\*[^]*?\*\/\n?/g, '')

/** What a file of the project exports. */
async function valuesOf(entry, root) {
  const { code, scope } = await bundle(entry, root)
  return runInThisContext(inFunction(`${code}\nreturn ${scope}`), { filename: entry })
}

/** The script and the style that stand in the page for the staff. */
export async function everyoneParts(root = PROJECT) {
  const { code } = await bundle('src/lib/everyone-page.ts', root), style = await readFile(new URL('src/lib/everyone.css', root), 'utf8')
  return { script: inScriptTag(inFunction(code)), style: withoutComments(style).replace(/\s*\n\s*/g, '') }
}

/** All files of the page, name → content. Nothing is written before everything is right. */
export async function build({ root = PROJECT, test = false, site = '' } = {}) {
  if (site && !/^https:\/\/[^/]+\/(.*\/)?$/.test(site)) throw new Error(`SITE is the full address of the page and ends with a slash, not ${site}`)
  const find = async pattern => (await Array.fromAsync(glob(pattern, { cwd: fileURLToPath(root) }))).map(path => path.replaceAll('\\', '/')).sort()
  const read = async (paths, encoding) => new Map(await Promise.all(paths.map(async path => [path, await readFile(new URL(path, root), encoding)])))
  const { TEXTS } = await valuesOf('src/app/texts.ts', root), links = await valuesOf('src/app/links.ts', root), problems = gaps(TEXTS.en, TEXTS.ar, 'src/app/texts.ts: ')
  for (const file of ['src/lib/say.ts', 'src/lib/words.ts']) problems.push(...unpaired(await valuesOf(file, root), `${file}: `))

  const files = new Map(), put = (name, content) => files.set(name, Buffer.from(content))
  for (const [path, content] of await read(await find('{LICENSE,THIRD-PARTY.md,fonts/*.woff2,fonts/OFL-*.txt,public/**/*.*}'))) put(path.replace(/^public\//, ''), content)
  const named = (name, content, type) => { const full = `${name}.${printOf(content)}.${type}`; put(full, content); return full }

  const styles = await read(['fonts/fonts.css', 'src/app/base.css', ...await find('src/app/*/*.css')], 'utf8'), fonts = styles.get('fonts/fonts.css')
  const staff = named('staff', staffFile(await everyoneParts(root), fonts, files), 'js'), app = await bundle('src/app/main.ts', root)
  problems.push(...wordsInCode(app.sources))
  const file = {
    style: named('app', withoutComments([fonts.replace(/url\((?=[\w-]+\.woff2)/g, 'url(fonts/'), ...[...styles.values()].slice(1)].join('')), 'css'),
    app: named('app', `// Zumala, MIT licence. The files that this one is made of, with their comments: ${links.CODE}\n${
      inFunction(app.code + (test ? forTests(app) : ''), `const STAFF_FILE = './${staff}'\n`)}\n`, 'js'),
  }

  put('first.js', await readFile(new URL('src/first.js', root)))
  put('index.html', (await readFile(new URL('src/index.html', root), 'utf8')).replace(/^.*\{\{site\}\}.*\n/gm, line => (site ? line : '')).replace(/\{\{([\w.]+)\}\}/g, (_, place) => {
    const text = place.split('.').reduce((tree, key) => tree?.[key], { ...TEXTS, file, site })
    if (typeof text !== 'string') problems.push(`src/index.html asks for ${place}, and there is no such text`)
    return String(text).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
  }))
  const all = [...files].sort(([a], [b]) => (a < b ? -1 : 1)), kept = all.map(([name]) => name).filter(isKept), version = printOf(Buffer.concat(all.flatMap(([name, content]) => [Buffer.from(name), content])))
  put('sw.js', inFunction((await bundle('src/sw.ts', root)).code, `const FILES = ${JSON.stringify(kept)}, VERSION = '${version}'\n`) + '\n')

  const sources = await read(await find('{src/**/*.*,public/*.{svg,webmanifest},fonts/fonts.css}'), 'utf8')
  problems.push(...missingIn(files), ...foreignIn(files, [site, ...Object.values(links)].filter(Boolean), sources))
  if (site) problems.push(...WITH_IT.filter(name => !files.has(name)).map(name => `${name} is not there, and the page does not go public without it`))
  if (problems.length) throw new Error(problems.join('\n'))
  return new Map([...files].sort(([a], [b]) => (a < b ? -1 : 1)))
}

/** window.zumala = what main.ts offers, and files: path → what this file offers. A test can jump to a state with it, and try every helper in the real page. */
const forTests = ({ scope, scopes }) => `\nconst files = { ${[...scopes].map(([path, scope]) => `'${path}': ${scope}`).join(', ')} }\n${scope}.page.then(page => { window.zumala = { ...page, files } })`

/** The page may not load anything by code, so the fonts of the staff page come as text in a script. Only the download asks for it. */
function staffFile(parts, css, files) {
  const faces = [...css.matchAll(/@font-face\{font-family:'([^']+)';font-weight:([\d ]+);[^}]*url\(([\w-]+\.woff2)\)[^}]*unicode-range:\s*([^;}]+)/g)]
  return `const file = text => new Blob([Uint8Array.from(atob(text), letter => letter.charCodeAt(0))], { type: 'font/woff2' })
export const parts = ${JSON.stringify(parts)}
export const fonts = [
${faces.map(([, family, weight, name, range]) => `  { ...${JSON.stringify({ family, weight, range })}, data: file('${files.get(`fonts/${name}`)?.toString('base64') ?? ''}') },`).join('\n')}
]
`
}

// ---- What stops the build

/** Both languages have to have the same texts. A text may be empty when it is empty in both. */
function gaps(en, ar, place) {
  const isTree = value => typeof value === 'object' && value !== null, isMissing = text => text === undefined || text === null || text.trim?.() === ''
  if (isTree(en) && isTree(ar)) return [...new Set([...Object.keys(en), ...Object.keys(ar)])].flatMap(key => gaps(en[key], ar[key], /[\w$]$/.test(place) ? `${place}.${key}` : place + key))
  if (isMissing(en) !== isMissing(ar)) return [`${place} is missing in ${isMissing(en) ? 'English' : 'Arabic'}`]
  return typeof en === typeof ar ? [] : [`${place} is a ${typeof en} in English and a ${typeof ar} in Arabic`]
}
/** The library keeps a text for people as { ar, en }. */
function unpaired(value, place) {
  if (typeof value !== 'object' || value === null) return []
  if ('ar' in value || 'en' in value) return gaps(value.en, value.ar, place)
  return Object.entries(value).flatMap(([key, inside]) => unpaired(inside, /[\w$]$/.test(place) ? `${place}.${key}` : place + key))
}
/** Words that are written into the code of a screen exist in one language only: Arabic letters anywhere, and plain text in h() or in a name for screen readers. */
function wordsInCode(sources) {
  const spoken = /\bh\(\s*'[\w-]+',\s*(?:\{[^{}]*\}|undefined),\s*('[^'\n]*\p{L}{2}[^'\n]*')|(?:'aria-label'|\b(?:title|placeholder|alt)):\s*('[^'\n]*\p{L}{2}[^'\n]*')|(['"`][^'"`\n]*[\u0600-\u06ff][^'"`\n]*['"`])/gu
  return [...sources].filter(([path]) => path.startsWith('src/app/') && path !== 'src/app/texts.ts').flatMap(([path, code]) =>
    [...code.replace(/\s\/\/ .*$/gm, '').matchAll(spoken)].map(([, inside, name, arabic]) => `${path}: ${inside ?? name ?? arabic} is written into the code. Words for people stand in src/app/texts.ts, in both languages`))
}

const WITH_IT = ['LICENSE', 'THIRD-PARTY.md', 'social.png']
const isKept = name => name !== 'sw.js' && name !== 'social.png' // that picture is for shared links only, and the page never shows it
const NAMED = {
  html: /\b(?:src|href)="([^":#]+)"/g,
  css: /url\(["']?([^"':)#]+)["']?\)/g,
  js: /["'`](?:\.\/)?([\w./-]+\.js)["'`]/g,
  webmanifest: /"src"\s*:\s*"([^"]+)"/g,
}
const namedIn = (name, content) => [...String(content).matchAll(NAMED[name.split('.').at(-1)] ?? /(?!)/g)].map(([, file]) => file).filter(file => !file.startsWith('//'))
/** Every file that is named has to be there, and the service worker has to keep exactly the files that are there. */
export function missingIn(files) {
  const kept = JSON.parse(String(files.get('sw.js')).match(/^const FILES = (\[.*?\])/m)[1])
  return [
    ...[...files].flatMap(([name, content]) => namedIn(name, content).filter(file => !files.has(file)).map(file => `${name} names ${file}, and there is no such file`)),
    ...[...files.keys()].filter(name => isKept(name) && !kept.includes(name)).map(name => `${name} is missing from the list of the service worker, so the page would not work without the internet`),
    ...kept.filter(name => !files.has(name)).map(name => `the service worker keeps ${name}, and there is no such file`),
  ]
}

const NAMESPACES = ['http://www.w3.org/', 'http://schemas.openxmlformats.org/'] // names that look like an address. Nobody asks for them.
const ADDRESS = /(?:\b(?:https?|wss?):)?(?<=[:"'`(\s=])\/\/[\w-]+(?:\.[\w-]+)+[\w./-]*/g
/** The page asks no other site for anything. allowed: the link in the About box, and the address of the page itself. */
function foreignIn(files, allowed, sources) {
  return [...files].filter(([name]) => /\.(html|css|js|svg|webmanifest)$/.test(name)).flatMap(([name, content]) => {
    const found = [...new Set(String(content).match(ADDRESS))].filter(address => ![...NAMESPACES, ...allowed].some(start => address.startsWith(start)))
    return found.map(address => `${address} is the address of another site. It stands in ${[...sources].filter(([, text]) => text.includes(address)).map(([path]) => path).join(', ') || name}`)
  })
}

// ---- Writing

/** Empties the folder first, so that nothing old goes public. */
export async function write(files, folder) {
  await rm(folder, { recursive: true, force: true })
  for (const [name, content] of files) {
    const file = new URL(name, folder)
    await mkdir(dirname(fileURLToPath(file)), { recursive: true })
    await writeFile(file, content)
  }
}

/** The page for the tests of the library, made fresh, with its address. It lies in a folder of its own, because dist/ is what goes public. */
export async function proofPage() {
  const folder = new URL('dist-proof/', PROJECT), page = new URL('proof.html', folder), fresh = new URL(`proof-${process.pid}.html`, folder) // under a name of its own until it is complete: another test may open the page at the same moment
  const { code } = await bundle('test/browser/proof.ts', PROJECT)
  await mkdir(folder, { recursive: true })
  await writeFile(fresh, `<!DOCTYPE html>\n<meta charset="utf-8">\n<title>Proof</title>\n<body style="margin:0">\n<script>window.PARTS = ${JSON.stringify(await everyoneParts()).replaceAll('</', '<\\/')}</script>\n<script>${inScriptTag(inFunction(code))}</script>\n`)
  await rename(fresh, page)
  return page.href
}

if (import.meta.main) {
  const test = process.argv.includes('--test'), folder = test ? 'dist-test/' : 'dist/', files = await build({ test, site: process.env.SITE }).catch(error => { console.error(`${error.message}\nNothing was written.`); process.exit(1) })
  await write(files, new URL(folder, PROJECT))
  const kb = bytes => `${(bytes / 1024).toFixed(1)} KB`.padStart(9), small = new Map([...files].map(([name, content]) => [name, gzipSync(content).length])), longest = Math.max(...[...files.keys()].map(name => name.length))
  for (const [name, content] of files) console.log(`${folder}${name.padEnd(longest)} ${kb(content.length)} ${kb(small.get(name))} compressed`)
  const sum = names => names.reduce((all, name) => all + small.get(name), 0), first = ['index.html', ...namedIn('index.html', files.get('index.html'))]
  console.log(`\nThe first visit asks for ${first.length} files, ${kb(sum(first)).trim()} compressed. For the work without the internet the browser then keeps all ${files.size}, ${kb(sum([...files.keys()])).trim()}.`)
  const missing = WITH_IT.filter(name => !files.has(name))
  if (missing.length) console.log(`Not there yet, and needed before the page goes public: ${missing.join(', ')}`)
}
