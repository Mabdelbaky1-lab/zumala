// A check has to end when it is done. On a Mac, Chrome wakes its updater after about 20 seconds. That program lives on and keeps
// the pipe of Chrome open, and Node waited for the pipe for ever: every line said "passed", and the next command never began.
// Here a sleeping program holds the pipe in the same way, so nobody has to wait for the updater.
//   node test/browser/ends.mjs webkit
// starts three checks in the engine of Safari beside each other. Each of them has to build the same small program first.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { CHROME } from '../../tools/chrome.mjs'

const SELF = fileURLToPath(import.meta.url), WORK = fileURLToPath(new URL('../../dist-proof/', import.meta.url))
if (process.argv[2] === 'one check') {
  // The helper for Safari's engine opens files only
  const file = process.argv[3]
  const { chrome } = await import('../../tools/chrome.mjs'), { webkit } = await import('../../tools/webkit.mjs')
  const browser = await (file ? webkit() : chrome()), page = await browser.page(file ?? 'data:text/html,<p>ready')
  assert.equal(await page.run('document.body.textContent'), 'ready')
  await browser.close()
  console.log('done')
} else if (process.argv[2] === 'webkit') {
  await mkdir(WORK, { recursive: true })
  await rm(join(WORK, 'webkit'), { force: true })
  const folder = await mkdtemp(join(WORK, 'ends-')), file = join(folder, 'ready.html')
  try {
    await writeFile(file, '<p>ready')
    const one = () => {
      const check = spawn(process.execPath, [SELF, 'one check', pathToFileURL(file).href], { stdio: ['ignore', 'ignore', 'inherit'] })
      return new Promise(ended => check.on('exit', ended))
    }
    assert.deepEqual(await Promise.all([one(), one(), one()]), [0, 0, 0], 'each of the three did its work and ended')
  } finally { await rm(folder, { recursive: true, force: true }) }
  console.log('Three checks in the engine of Safari started beside each other, and all of them worked.')
} else if (process.platform === 'win32') console.log('Not needed on Windows: programs there do not inherit the pipe.')
else {
  await mkdir(WORK, { recursive: true })
  const folder = await mkdtemp(join(WORK, 'ends-')), starter = join(folder, 'chrome.sh'), sleeper = join(folder, 'sleeper')
  try {
    await writeFile(starter, `#!/bin/sh\nsleep 60 &\necho $! > "${sleeper}"\nexec "${CHROME}" "$@"\n`)
    await chmod(starter, 0o755)
    const env = { ...process.env, CHROME: starter }
    const check = spawn(process.execPath, [SELF, 'one check'], { env, stdio: ['ignore', 'pipe', 'inherit'] })
    let done = 0
    check.stdout.on('data', text => { if (String(text).includes('done')) done = Date.now() })
    const code = await new Promise(ended => {
      check.on('exit', ended)
      setTimeout(() => { check.kill(); ended('still there') }, 30_000).unref()
    })
    assert.ok(done, 'the check did its work')
    assert.equal(code, 0, 'and then it ended by itself')
    const after = Date.now() - done
    assert.ok(after < 2000, `without waiting for anybody, but it took ${after} ms`)
    console.log(`A check ends ${after} ms after its work, also when a program that Chrome has started lives on.`)
  } finally {
    try { process.kill(Number(await readFile(sleeper, 'utf8'))) } catch { /* it never began, or it has ended */ }
    await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
}
