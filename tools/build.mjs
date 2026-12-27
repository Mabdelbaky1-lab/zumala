// Builds the page with Node alone.
//   npm run build                        writes dist/, which goes public as it is
//   npm run build -- --test              writes dist-test/, the same page with window.zumala, so that a test can reach every part of it
//   SITE=https://… npm run build         with the lines for shared links, which need the full address of the page
// It stops for a text in one language only, for an address of another site, and for a file that is named or kept for offline work and is
// not there.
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
const inAttribute = text => String(text).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
const byName = ([a], [b]) => (a < b ? -1 : 1)

/** What a file of the project exports. */
async function valuesOf(entry, root) {
  const { code, scope } = await bundle(entry, root)
  return runInThisContext(inFunction(`${code}\nreturn ${scope}`), { filename: entry })
}

/** The script and the style that stand in the page for the staff. */
export async function everyoneParts(root = PROJECT) {
  const { code } = await bundle('src/lib/everyone-page.ts', root), style = await readFile(new URL('src/lib/everyone.css', root), 'utf8')
  return { script: inScriptTag(inFunction(code)), style: withoutComments(style).replace(/\s*\n\s*/g, ''), notice: await noticeOf(root) }
}

/**
 * What the staff page carries from others, with their licences, for a comment at its end: the file goes from hand to hand without the
 * folder in which these texts lie. It names no address with https, because the page leads nowhere.
 */
async function noticeOf(root) {
  const read = async name => (await readFile(new URL(name, root), 'utf8')).trim()
  const [own, others, licence] = await Promise.all(['LICENSE', 'THIRD-PARTY.md', 'fonts/OFL-Readex-Pro.txt'].map(read))
  const fonts = [...others.matchAll(/^\| ([^|]+) \| (Copyright [^|]+) \| \[OFL/gm)].map(([, name, right]) => `${name}: ${right}`)
  const code = [...others.matchAll(/^> ?(.*)$/gm)].map(([, line]) => line).join('\n')
  const text = licence.slice(licence.indexOf('SIL OPEN FONT LICENSE'))
  if (fonts.length !== 3 || !code.startsWith('Copyright') || !text.startsWith('SIL')) throw new Error('THIRD-PARTY.md has another form, so the staff page could not name its fonts and code')
  return ['This page was made with Zumala.', own, 'It contains code that follows the QR Code generator library:', code,
    'and these fonts, each under the licence below:', fonts.join('\n'), text]
    .join('\n\n').replace(/https?:\/\//g, '').replace(/^-{3,}$/gm, '').replaceAll('--', '-')
}

/** All files of the page, name → content. Nothing is written before everything is right. */
export async function build({ root = PROJECT, test = false, site = '' } = {}) {
  if (site && !/^https:\/\/[^/]+\/(.*\/)?$/.test(site)) {
    throw new Error(`SITE is the full address of the page and ends with a slash, not ${site}`)
  }
  const find = async pattern =>
    (await Array.fromAsync(glob(pattern, { cwd: fileURLToPath(root) }))).map(path => path.replaceAll('\\', '/')).sort()
  const read = async (paths, encoding) =>
    new Map(await Promise.all(paths.map(async path => [path, await readFile(new URL(path, root), encoding)])))

  const { TEXTS } = await valuesOf('src/app/texts.ts', root), links = await valuesOf('src/app/links.ts', root)
  const problems = gaps(TEXTS.en, TEXTS.ar, 'src/app/texts.ts: ')
  for (const file of ['src/lib/say.ts', 'src/lib/words.ts']) problems.push(...unpaired(await valuesOf(file, root), `${file}: `))

  const files = new Map(), put = (name, content) => files.set(name, Buffer.from(content))
  const asTheyAre = await find('{LICENSE,THIRD-PARTY.md,fonts/*.woff2,fonts/OFL-*.txt,public/**/*.*}')
  for (const [path, content] of await read(asTheyAre)) put(path.replace(/^public\//, ''), content)
  /** With the print of its content in the name, so that no browser ever shows an old file. */
  const named = (name, content, type) => { const full = `${name}.${printOf(content)}.${type}`; put(full, content); return full }

  const styles = await read(['fonts/fonts.css', 'src/app/base.css', ...await find('src/app/*/*.css')], 'utf8')
  const [fonts, ...others] = styles.values(), app = await bundle('src/app/main.ts', root)
  const staff = named('staff', staffFile(await everyoneParts(root), fonts, files), 'js')
  const file = {
    style: named('app', withoutComments([fonts.replace(/url\((?=[\w-]+\.woff2)/g, 'url(fonts/'), ...others].join('')), 'css'),
    app: named('app', `// Zumala, MIT licence. The files that this one is made of, with their comments: ${links.CODE}\n${
      inFunction(app.code + (test ? forTests(app) : ''), `const STAFF_FILE = './${staff}'\n`)}\n`, 'js'),
  }

  put('first.js', await readFile(new URL('src/first.js', root)))
  const page = await readFile(new URL('src/index.html', root), 'utf8')
  put('index.html', page.replace(/^.*\{\{site\}\}.*\n/gm, line => (site ? line : '')).replace(/\{\{([\w.]+)\}\}/g, (_, place) => {
    const text = place.split('.').reduce((tree, key) => tree?.[key], { ...TEXTS, file, site })
    if (typeof text !== 'string') problems.push(`src/index.html asks for ${place}, and there is no such text`)
    return inAttribute(text)
  }))
  const kept = [...files.keys()].filter(isKept).sort()
  const version = printOf(Buffer.concat([...files].sort(byName).flatMap(([name, content]) => [Buffer.from(name), content])))
  const worker = await bundle('src/sw.ts', root)
  put('sw.js', `${inFunction(worker.code, `const FILES = ${JSON.stringify(kept)}, VERSION = '${version}'\n`)}\n`)

  const sources = await read(await find('{src/**/*.*,public/*.{svg,webmanifest},fonts/fonts.css}'), 'utf8')
  problems.push(...missingIn(files), ...foreignIn(files, [site, ...Object.values(links)].filter(Boolean), sources))
  if (site) {
    const missing = WITH_IT.filter(name => !files.has(name))
    problems.push(...missing.map(name => `${name} is not there, and the page does not go public without it`))
  }
  if (problems.length) throw new Error(problems.join('\n'))
  return new Map([...files].sort(byName))
}

/**
 * window.zumala = what main.ts offers, and files: path → what this file offers. A test can jump to a state with it, and try every helper
 * in the real page.
 */
const forTests = ({ scope, scopes }) => {
  const files = [...scopes].map(([path, scope]) => `'${path}': ${scope}`)
  return `\nconst files = { ${files.join(', ')} }\n${scope}.page.then(page => { window.zumala = { ...page, files } })`
}

/** The page may not load anything by code, so the fonts of the staff page come as text in a script. Only the download asks for it. */
function staffFile(parts, css, files) {
  const FACE = /@font-face\{font-family:'([^']+)';font-weight:([\d ]+);[^}]*url\(([\w-]+\.woff2)\)[^}]*unicode-range:\s*([^;}]+)/g
  const fonts = [...css.matchAll(FACE)].map(([, family, weight, name, range]) => {
    const data = files.get(`fonts/${name}`)?.toString('base64') ?? ''
    return `  { ...${JSON.stringify({ family, weight, range })}, data: file('${data}') },`
  })
  return `const file = text => new Blob([Uint8Array.from(atob(text), letter => letter.charCodeAt(0))], { type: 'font/woff2' })
export const parts = ${JSON.stringify(parts)}
export const fonts = [
${fonts.join('\n')}
]
`
}

// ---- What stops the build

const under = (place, key) => (/[\w$]$/.test(place) ? `${place}.${key}` : place + key)
const isTree = value => typeof value === 'object' && value !== null
/** Both languages have to have the same texts. A text may be empty when it is empty in both. */
function gaps(en, ar, place) {
  const isMissing = text => text === undefined || text === null || text.trim?.() === ''
  if (isTree(en) && isTree(ar)) {
    return [...new Set([...Object.keys(en), ...Object.keys(ar)])].flatMap(key => gaps(en[key], ar[key], under(place, key)))
  }
  if (isMissing(en) !== isMissing(ar)) return [`${place} is missing in ${isMissing(en) ? 'English' : 'Arabic'}`]
  return typeof en === typeof ar ? [] : [`${place} is a ${typeof en} in English and a ${typeof ar} in Arabic`]
}
/** The library keeps a text for people as { ar, en }. */
function unpaired(value, place) {
  if (!isTree(value)) return []
  if ('ar' in value || 'en' in value) return gaps(value.en, value.ar, place)
  return Object.entries(value).flatMap(([key, inside]) => unpaired(inside, under(place, key)))
}

const WITH_IT = ['LICENSE', 'THIRD-PARTY.md', 'social.png']
const isKept = name => name !== 'sw.js' && name !== 'social.png' // that picture is for shared links only, and the page never shows it
const NAMED = {
  html: /\b(?:src|href)="([^":#]+)"/g,
  css: /url\(["']?([^"':)#]+)["']?\)/g,
  js: /["'`](?:\.\/)?([\w./-]+\.js)["'`]/g,
  webmanifest: /"src"\s*:\s*"([^"]+)"/g,
}
/** The files that a file asks for. */
function namedIn(name, content) {
  const form = NAMED[name.split('.').at(-1)]
  return form ? [...String(content).matchAll(form)].map(([, file]) => file).filter(file => !file.startsWith('//')) : []
}
/** Every file that is named has to be there, and the service worker has to keep exactly the files that are there. */
export function missingIn(files) {
  const kept = JSON.parse(String(files.get('sw.js')).match(/^const FILES = (\[.*?\])/m)[1])
  const forgotten = [...files.keys()].filter(name => isKept(name) && !kept.includes(name)), gone = kept.filter(name => !files.has(name))
  return [
    ...[...files].flatMap(([name, content]) =>
      namedIn(name, content).filter(file => !files.has(file)).map(file => `${name} names ${file}, and there is no such file`)),
    ...forgotten.map(name => `${name} is missing from the list of the service worker, so the page would not work without the internet`),
    ...gone.map(name => `the service worker keeps ${name}, and there is no such file`),
  ]
}

const NAMESPACES = ['http://www.w3.org/', 'http://schemas.openxmlformats.org/'] // names that look like an address. Nobody asks for them.
const ADDRESS = /(?:\b(?:https?|wss?):)?(?<=[:"'`(\s=])\/\/[\w-]+(?:\.[\w-]+)+[\w./-]*/g
/** The page asks no other site for anything. allowed: the link in the About box, and the address of the page itself. */
function foreignIn(files, allowed, sources) {
  const isForeign = address => ![...NAMESPACES, ...allowed].some(start => address.startsWith(start))
  return [...files].filter(([name]) => /\.(html|css|js|svg|webmanifest)$/.test(name)).flatMap(([name, content]) =>
    [...new Set(String(content).match(ADDRESS))].filter(isForeign).map(address => {
      const places = [...sources].filter(([, text]) => text.includes(address)).map(([path]) => path)
      return `${address} is the address of another site. It stands in ${places.join(', ') || name}`
    }))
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

/** The address of the page for the tests of the library, made fresh. It has a folder of its own, because dist/ is what goes public. */
export async function proofPage() {
  // under a name of its own until it is complete: another test may open the page at the same moment
  const folder = new URL('dist-proof/', PROJECT), page = new URL('proof.html', folder), fresh = new URL(`proof-${process.pid}.html`, folder)
  const { code } = await bundle('test/browser/proof.ts', PROJECT), parts = JSON.stringify(await everyoneParts()).replaceAll('</', '<\\/')
  await mkdir(folder, { recursive: true })
  await writeFile(fresh, `<!DOCTYPE html>
<meta charset="utf-8">
<title>Proof</title>
<body style="margin:0">
<script>window.PARTS = ${parts}</script>
<script>${inScriptTag(inFunction(code))}</script>
`)
  await rename(fresh, page)
  return page.href
}

if (import.meta.main) {
  const test = process.argv.includes('--test'), folder = test ? 'dist-test/' : 'dist/'
  const files = await build({ test, site: process.env.SITE }).catch(error => {
    console.error(`${error.message}\nNothing was written.`)
    process.exit(1)
  })
  await write(files, new URL(folder, PROJECT))

  const small = new Map([...files].map(([name, content]) => [name, gzipSync(content).length]))
  const kb = bytes => `${(bytes / 1024).toFixed(1)} KB`, sum = names => kb(names.reduce((all, name) => all + small.get(name), 0))
  const longest = Math.max(...[...files.keys()].map(name => name.length))
  for (const [name, content] of files) {
    console.log(`${folder}${name.padEnd(longest)} ${kb(content.length).padStart(9)} ${kb(small.get(name)).padStart(9)} compressed`)
  }
  const first = ['index.html', ...namedIn('index.html', files.get('index.html'))]
  console.log(`\nThe first visit asks for ${first.length} files, ${sum(first)} compressed.`)
  console.log(`For the work without the internet the browser then keeps all ${files.size}, ${sum([...files.keys()])}.`)
  const missing = WITH_IT.filter(name => !files.has(name))
  if (missing.length) console.log(`Not there yet, and needed before the page goes public: ${missing.join(', ')}`)
}
