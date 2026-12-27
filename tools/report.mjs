// Says what was tested, and only that.
//   node tools/report.mjs          writes the table "What was tested" into both READMEs, from the results that lie in dist-results/. A
//                                  browser without a new result keeps the line that stands there.
//   node tools/report.mjs --run    runs every check of the project, one after the other, and prints how each has ended. It leaves the
//                                  table alone, because on another computer it would forget what was tested before.
//   node tools/report.mjs --run agree names    only these
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { arch, release } from 'node:os'

const PROJECT = new URL('../', import.meta.url), RESULTS = new URL('dist-results/', PROJECT)
/**
 * In the order of the specification. here: not on the machines of GitHub. They are as fast as they like, need no pictures for the
 * READMEs, and try the other browsers in jobs of their own.
 */
const CHECKS = [
  { name: 'test' }, { name: 'types' }, { name: 'build' }, { name: 'agree' }, { name: 'names' }, { name: 'words' }, { name: 'path' },
  { name: 'offline' }, { name: 'danger' }, { name: 'audit' }, { name: 'keys' }, { name: 'speed', here: true },
  { name: 'browsers', here: true }, { name: 'pictures', here: true }, { name: 'screens' },
]
const BROWSERS = { chrome: 'Chrome', edge: 'Edge', firefox: 'Firefox', safari: 'Safari' }
const WORDS = {
  en: {
    head: ['Browser', 'Version', 'System', 'Date', 'Result'],
    passed: 'Passed', failed: 'Failed', 'not tested here': 'Not tested here',
  },
  ar: {
    head: ['المتصفح', 'الإصدار', 'النظام', 'التاريخ', 'النتيجة'],
    passed: 'اجتاز', failed: 'لم يجتز', 'not tested here': 'لم يُختبر هنا',
  },
}
const MONTHS = { en: 'en-GB', ar: 'ar-EG-u-nu-latn' } // the months as they are said in Riyadh, and the digits of the page
const dayOf = (date, lang) =>
  new Intl.DateTimeFormat(MONTHS[lang], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(date))

/** One line for each browser. The newest result counts. A browser without one keeps its line in the page, or was not tested. */
export function tableOf(results, lang, page = '') {
  const { head, ...words } = WORDS[lang], row = cells => `| ${cells.join(' | ')} |`
  const lines = Object.entries(BROWSERS).map(([what, name]) => {
    const [last] = results.filter(one => one.what === what && one.date).sort((a, b) => b.date.localeCompare(a.date))
    const known = page.split('\n').find(line => line.startsWith(`| ${name} |`))
    if (!last && known) return known
    const { version = '', system = '', date, result = 'not tested here' } = last ?? {}
    return row([name, version, system, date ? dayOf(date, lang) : '', words[result]])
  })
  return [row(head), row(head.map(() => '---')), ...lines].join('\n')
}

/** Puts a table between the two marks of a page. */
export function withTable(page, table) {
  const marks = /(<!-- tested -->\n)[^]*?(\n<!-- \/tested -->)/
  if (!marks.test(page)) throw new Error('The page has no place for the table: <!-- tested --> and <!-- /tested -->')
  return page.replace(marks, (_, start, end) => start + table + end)
}

/** Keeps the result of one browser. test/whole/browsers.mjs calls it, on every machine. */
export async function keep(result) {
  await mkdir(RESULTS, { recursive: true })
  const name = [result.what, result.system ?? '', result.date ?? ''].join('-').replace(/[^\w.-]+/g, '-')
  await writeFile(new URL(`${name}.json`, RESULTS), `${JSON.stringify(result, null, 2)}\n`)
}
async function kept() {
  const files = existsSync(RESULTS) ? (await readdir(RESULTS)).filter(name => name.endsWith('.json')) : []
  return Promise.all(files.map(async name => JSON.parse(await readFile(new URL(name, RESULTS), 'utf8'))))
}

/** Runs all checks or those that are named, also after one that fails. */
function runAll(names) {
  const unknown = names.filter(name => !CHECKS.some(check => check.name === name))
  if (unknown.length) throw new Error(`There is no check called ${unknown.join(' or ')}`)
  const results = CHECKS.filter(({ name }) => !names.length || names.includes(name)).map(({ name, here }) => {
    if (here && process.env.CI) return [name, 'not tested here']
    console.log(`\nnpm run ${name}`)
    const start = performance.now(), how = { cwd: PROJECT, stdio: 'inherit', shell: process.platform === 'win32' }
    const { status } = spawnSync('npm', ['run', name], how)
    return [name, status === 0 ? 'passed' : 'failed', `${((performance.now() - start) / 1000).toFixed(0)} s`]
  })
  console.log(`\nNode ${process.version}, ${process.platform} ${release()} ${arch()}\n`)
  for (const [name, ...result] of results) console.log(`${name.padEnd(9)} ${result.join(', ')}`)
  return results.every(([, result]) => result !== 'failed')
}

if (import.meta.main) {
  const [run, ...names] = process.argv.slice(2)
  if (run === '--run') process.exit(runAll(names) ? 0 : 1)
  const results = await kept()
  for (const [name, lang] of [['README.md', 'en'], ['README.ar.md', 'ar']]) {
    const file = new URL(name, PROJECT)
    if (!existsSync(file)) console.log(`${name} does not exist yet, so nothing was written into it`)
    else {
      const page = await readFile(file, 'utf8')
      await writeFile(file, withTable(page, tableOf(results, lang, page)))
    }
  }
}
