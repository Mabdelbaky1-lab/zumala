// The tools that read the pictures and types of this project, and the program that puts it together.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execPath } from 'node:process'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { serve } from '../../tools/serve.mjs'

test('run.mjs runs every check, also after one that fails, and a check that does not exist never counts as passed', () => {
  const folder = mkdtempSync(join(tmpdir(), 'zumala-run-')), at = (name: string) => join(folder, name)
  const run = (...words: string[]) =>
    spawnSync(execPath, [fileURLToPath(new URL('../../tools/run.mjs', import.meta.url)), ...words], { encoding: 'utf8' })
  try {
    writeFileSync(pathToFileURL(at('good.mjs')), `console.log('good, with', process.argv.slice(2).join())`)
    writeFileSync(pathToFileURL(at('bad.mjs')), `throw new Error('wrong')`)
    const all = run(at('bad.mjs'), at('missing.mjs'), at('good.mjs'), 'webkit')
    assert.match(all.stdout, /good, with webkit/, 'the one after the bad ones has run, with the word that is no file')
    assert.match(all.stdout, /missing\.mjs +does not exist yet/)
    assert.match(all.stdout, /bad\.mjs +failed/)
    assert.match(all.stdout, /good\.mjs +passed/)
    assert.equal(all.status, 1)
    assert.equal(run(at('good.mjs')).status, 0)
    assert.equal(run(at('missing.mjs')).status, 1)
    const shared = (share: string) => spawnSync(
      execPath,
      [fileURLToPath(new URL('../../tools/run.mjs', import.meta.url)), at('good.mjs'), at('bad.mjs'), at('good.mjs')],
      { encoding: 'utf8', env: { ...process.env, SHARE: share } })
    assert.deepEqual(['1/2', '2/2', ''].map(share => shared(share).stdout.match(/passed|failed/g)?.length), [2, 1, 3], 'nobody is left out')
    assert.deepEqual(['1/2', '2/2', '3/2'].map(share => shared(share).status), [0, 1, 1], 'a share without a check is a mistake')
  } finally { rmSync(folder, { recursive: true, force: true }) }
})

test('serve.mjs gives the files of one folder below /zumala/, as GitHub Pages does, and nothing else', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'zumala-serve-'))
  const site = join(folder, 'site')
  const write = (name: string, text: string) => writeFileSync(pathToFileURL(join(folder, name)), text)
  mkdirSync(join(site, 'fonts'), { recursive: true })
  write('site/index.html', '<p>first')
  write('site/app.js', 'let a')
  write('site/fonts/OFL.txt', 'licence')
  write('secret.txt', 'not for everyone')
  const { address, asked, close } = await serve(site), at = (name: string, headers = {}) => fetch(address + name, { headers })
  try {
    assert.match(address, /^http:\/\/localhost:\d+\/zumala\/$/)
    assert.equal(await (await at('')).text(), '<p>first')
    assert.equal((await fetch(new URL('/', address))).url, address, 'who asks for the top is led to the page')
    for (const [name, type] of [['', 'text/html'], ['app.js', 'text/javascript'], ['fonts/OFL.txt', 'text/plain']])
      assert.match((await at(name!)).headers.get('content-type')!, new RegExp(`^${type}`))
    for (const name of ['missing.js', 'fonts', 'fonts/', '../secret.txt', '%2e%2e/secret.txt', '..%2fsecret.txt', '%'])
      assert.equal((await at(name)).status, 404, name)
    assert.equal((await fetch(new URL('/app.js', address))).status, 404, 'an address that forgets the folder of the project')

    const { headers } = await at('app.js'), known = { 'if-none-match': headers.get('etag')! }
    assert.equal(headers.get('cache-control'), 'max-age=600')
    assert.equal((await at('app.js', known)).status, 304)
    write('site/app.js', 'let b')
    assert.equal(await (await at('app.js', known)).text(), 'let b')
    assert.ok(asked.includes('/zumala/missing.js'))
  } finally {
    await close()
    rmSync(folder, { recursive: true, force: true })
  }
  await assert.rejects(at(''), 'and after close() nobody answers')
})

test('everything works in a folder with a space or with Arabic letters in its name', () => {
  // An address says %20 and %D8 there, and no folder has such a name. fileURLToPath() turns it into the path that is meant.
  for (const folder of ['tools/', 'test/'].map(name => new URL('../../' + name, import.meta.url))) {
    for (const name of readdirSync(folder, { recursive: true }).filter(name => /\.m?[jt]s$/.test(name))) {
      assert.doesNotMatch(readFileSync(new URL(name, folder), 'utf8'), /import\.meta\.url\)\.pathname/, name)
    }
  }
})
