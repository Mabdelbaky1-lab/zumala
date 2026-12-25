// Builds with Node alone. Our files use only two forms of import and export, so 40 lines replace a bundler.
//   node tools/build.mjs     writes dist/core.js, dist/everyone.js and dist/proof.html
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { stripTypeScriptTypes } from 'node:module'

const root = new URL('../', import.meta.url)
const IMPORT = /^import\s*\{([^}]*)\}\s*from\s*'(\.[^']+)'/gm                       // import { a, b as c } from './x.ts'
const REEXPORT = /^export\s*\{([^}]*)\}\s*from\s*'(\.[^']+)'/gm                     // export { a } from './x.ts'
const EXPORT = /^export (?=(?:async )?(?:const|let|function\*?|class)\s+([\w$]+))/gm // export const a = …
const names = (list, as) => list.split(',').map(name => name.trim()).filter(Boolean).map(name => name.replace(/\s+as\s+/, as))

/** One plain script with a file and everything it imports. Each file keeps a scope of its own, so names never clash. */
export async function bundle(entry) {
  const known = new Map(), out = []
  async function take(url) {
    if (known.has(url.href)) return known.get(url.href)
    const scope = `$${url.pathname.split('/').at(-1).replace(/\W/g, '_')}`
    known.set(url.href, scope)
    let code = stripTypeScriptTypes(await readFile(url, 'utf8')), exported = []
    for (const [, , from] of [...code.matchAll(IMPORT), ...code.matchAll(REEXPORT)]) await take(new URL(from, url))
    const scopeOf = from => known.get(new URL(from, url).href)
    code = code.replace(IMPORT, (_, list, from) => (names(list, '').length ? `const { ${names(list, ': ').join(', ')} } = ${scopeOf(from)}` : ''))
      .replace(REEXPORT, (_, list, from) => { exported.push(...names(list, ': ').map(name => `${name.split(': ').at(-1)}: ${scopeOf(from)}.${name.split(': ')[0]}`)); return '' })
      .replace(EXPORT, (_, name) => { exported.push(name); return '' })
    if (/^(import|export)\b/m.test(code)) throw new Error(`${url.pathname}: this form of import or export is not known here.`)
    out.push(`const ${scope} = (() => {\n${code.trim()}\nreturn { ${exported.join(', ')} }\n})()`)
    return scope
  }
  const last = await take(new URL(entry, root))
  return { code: `'use strict';\n${out.join('\n')}`.replace(/[ \t]+$/gm, '').replace(/\n{2,}/g, '\n').replaceAll('</script', '<\\/script'), last }
}

export async function everyoneParts() {
  const style = (await readFile(new URL('src/lib/everyone.css', root), 'utf8')).replace(/\s*\n\s*/g, '')
  return { script: `(() => {${(await bundle('src/lib/everyone-page.ts')).code}\n})()`, style }
}

/** The page for the tests of the library, made fresh, with its address. It lies in a folder of its own, because dist/ is what goes public. */
export async function proofPage() {
  const folder = new URL('dist-proof/', root), page = new URL('proof.html', folder), fresh = new URL(`proof-${process.pid}.html`, folder) // under a name of its own until it is complete: another test may open the page at the same moment
  const { code } = await bundle('test/browser/proof.ts')
  await mkdir(folder, { recursive: true })
  await writeFile(fresh, `<!DOCTYPE html>\n<meta charset="utf-8">\n<title>Proof</title>\n<body style="margin:0">\n<script>window.PARTS = ${JSON.stringify(await everyoneParts()).replaceAll('</', '<\\/')}</script>\n<script>${code}</script>\n`)
  await rename(fresh, page)
  return page.href
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  await mkdir(new URL('dist/', root), { recursive: true })
  const write = (name, text) => writeFile(new URL('dist/' + name, root), text).then(() => console.log(`dist/${name}  ${Math.round(Buffer.byteLength(text) / 1024)} KB`))
  const core = await bundle('src/lib/index.ts'), parts = `export default ${JSON.stringify(await everyoneParts())}\n`
  await write('core.js', `${core.code}\nexport const { ${core.code.match(/return \{ ([^}]*) \}\n\}\)\(\)$/)[1].replace(/: [^,]+/g, '')} } = ${core.last}\n`)
  await write('everyone.js', parts)
  await write('proof.html', await readFile(new URL(await proofPage()), 'utf8')) // until every test asks for proofPage()
}
