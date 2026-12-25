// Makes one plain script out of a file and everything it imports, with Node alone. Our files use only a few forms of import and export,
// so these lines replace a package. Each file keeps a scope of its own, so two files may use the same name.
import { readFile } from 'node:fs/promises'
import { stripTypeScriptTypes } from 'node:module'

const IMPORT = /^import\s*\{([^}]*)\}\s*from\s*'(\.[^']+)';?/gm                  // import { a, b as c } from './x.ts'
const REEXPORT = /^export\s*\{([^}]*)\}\s*from\s*'(\.[^']+)';?/gm                // export { a } from './x.ts'
const EXPORT = /^export (?=(?:async )?(?:const|function\*?|class)\s+([\w$]+))/gm // export const a = …
const COMMENT = /^[ \t]*(?:\/\/.*|\/\*(?:(?!\*\/)[^])*\*\/)[ \t]*$/gm            // whole lines only, so nothing inside a text is touched
const UNKNOWN = /^(?:import|export)\b(?!\s*\().*/m
const namesIn = list => list.split(',').map(name => name.trim()).filter(Boolean).map(name => name.split(/\s+as\s+/)).map(([name, as = name]) => ({ name, as }))

/** root: the folder of the project, as an address. scopes: path → the name under which the script holds what this file offers. scope: the one of the entry. sources: path → code without types and comments. */
export async function bundle(entry, root) {
  const files = new Map(), sources = new Map(), out = []

  async function take(url, asker) {
    const path = decodeURIComponent(url.href.slice(root.href.length)), known = files.get(path)
    if (known) return known
    if (files.has(path)) throw new Error(`${asker} and ${path} import each other, on their own or in a circle. Move what both need into a third file.`)
    files.set(path, undefined)

    let code
    try { code = stripTypeScriptTypes(await readFile(url, 'utf8')).replace(COMMENT, '') } catch (error) {
      throw new Error(error.code === 'ENOENT' ? `${asker} imports ${path}, and there is no such file.` : `${path}: ${error.message}`)
    }
    const from = new Map()
    for (const [, , file] of [...code.matchAll(IMPORT), ...code.matchAll(REEXPORT)]) from.set(file, await take(new URL(file, url), path))
    const chosen = (list, file) => namesIn(list).map(({ name, as }) => {
      if (!from.get(file).offers.includes(name)) throw new Error(`${path} imports ${name} from ${from.get(file).path}, but that file does not export it.`)
      return { name, as }
    })

    const offers = [], given = []
    code = code.replace(IMPORT, (_, list, file) => {
      const names = chosen(list, file).map(({ name, as }) => (name === as ? name : `${name}: ${as}`))
      return names.length ? `const { ${names.join(', ')} } = ${from.get(file).scope}` : ''
    }).replace(REEXPORT, (_, list, file) => {
      for (const { name, as } of chosen(list, file)) { offers.push(as); given.push(`${as}: ${from.get(file).scope}.${name}`) }
      return ''
    }).replace(EXPORT, (_, name) => { offers.push(name); given.push(name); return '' })
    const unknown = code.match(UNKNOWN)
    if (unknown) throw new Error(`${path}: the build does not know this form of import or export: ${unknown[0].slice(0, 80)}`)

    const file = { path, offers, scope: '$' + path.replace(/^src\//, '').replace(/\.ts$/, '').replace(/\W/g, '_') }
    files.set(path, file)
    sources.set(path, code)
    out.push(`const ${file.scope} = (() => {\n${code.trim()}\nreturn { ${given.join(', ')} }\n})()`)
    return file
  }

  const { scope } = await take(new URL(entry, root), 'The build')
  const scopes = new Map([...files].map(([path, file]) => [path, file.scope]))
  return { code: `'use strict'\n${out.join('\n')}`.replace(/[ \t]+$/gm, '').replace(/\n{2,}/g, '\n'), scope, scopes, sources }
}
