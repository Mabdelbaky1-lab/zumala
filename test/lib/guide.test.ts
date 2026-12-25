// The guide to the library, src/lib/README.md. It has to name what the library can do, and nothing that is gone.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'

const at = (path: string) => new URL(`../../${path}`, import.meta.url), read = (path: string) => readFileSync(at(path), 'utf8')
const GUIDE = read('src/lib/README.md')
const chapter = (number: number) => new RegExp(`^## ${number}\\. [^]*?(?=^## |(?![^]))`, 'm').exec(GUIDE)![0]
const wordsIn = (text: string) => new Set(text.match(/[\w.-]+/g))
const codeIn = (text: string) => [...text.matchAll(/```[^]*?```|`[^`]+`/g)].join(' ')

/** What index.ts exports: functions, constants and types. */
const GIVEN = [...read('src/lib/index.ts').matchAll(/^export (?:type )?\{([^}]+)\}/gm)]
  .flatMap(([, names]) => names!.split(',').map(name => name.trim()))
  .filter(Boolean)

test('the guide names everything that the library gives', () => {
  const named = new Set(codeIn(GUIDE).match(/\w+/g))
  assert.ok(GIVEN.length > 120)
  assert.deepEqual(GIVEN.filter(name => !named.has(name)), [])
})

test('and nothing that the library does not give', () => {
  const calls = [...chapter(3).matchAll(/^\| (`.*?) \|/gm)].flatMap(([, cell]) => cell!.match(/(?<![\w.])\w+(?=\()/g) ?? [])
  assert.ok(calls.length > 70)
  assert.deepEqual(calls.filter(name => !GIVEN.includes(name)), [])
})

test('every remark of the checks stands in the guide', () => {
  const codes = /^export type Code =([^]*?)\n\n/m.exec(read('src/lib/checks.ts'))![1]!.match(/[a-z]+(?:\.[a-z]+)+/g)!
  const explained = [...chapter(9).matchAll(/^\| (`.*?) \|/gm)].flatMap(([, cell]) => cell!.match(/[a-z]+(?:\.[a-z]+)+/g) ?? [])
  assert.ok(codes.length > 30)
  assert.deepEqual(explained.sort(), codes.sort())
})

test('its commands, files and modules exist', () => {
  const scripts = JSON.parse(read('package.json')).scripts
  assert.deepEqual([...GUIDE.matchAll(/npm run (\w+)/g)].map(([, name]) => name!).filter(name => !scripts[name]), [])
  const files = GUIDE.match(/\b(?:src|test|tools|fonts)\/[\w./-]*\w/g)!
  assert.ok(files.length > 15)
  assert.deepEqual(files.filter(file => !existsSync(at(file))), [])
  const modules = readdirSync(at('src/lib')).filter(file => file.endsWith('.ts')).map(file => file.slice(0, -3)), named = wordsIn(chapter(16))
  assert.deepEqual(modules.filter(name => !named.has(name)), [])
  assert.match(GUIDE, new RegExp(`\\b${modules.length} files\\b`))
})
