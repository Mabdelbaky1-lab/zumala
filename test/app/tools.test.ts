import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execPath } from 'node:process'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

test('run.mjs runs every check, also after one that fails, and a check that does not exist never counts as passed', () => {
  const folder = mkdtempSync(join(tmpdir(), 'zumala-run-')), at = (name: string) => join(folder, name)
  const run = (...words: string[]) => spawnSync(execPath, [new URL('../../tools/run.mjs', import.meta.url).pathname, ...words], { encoding: 'utf8' })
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
  } finally { rmSync(folder, { recursive: true, force: true }) }
})
