// Runs several checks one after the other, also when one of them fails, and says at the end how each has ended.
//   node tools/run.mjs test/browser/store.mjs test/browser/frame.mjs
// A check that does not exist yet counts as failed. Words that are no file go to every check.
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'

const isCheck = word => word.endsWith('.mjs'), words = process.argv.slice(2), checks = words.filter(isCheck), longest = Math.max(...checks.map(check => check.length))
let running, stopped = false
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { stopped = true; running?.kill(signal) }) // the check then stops its browser, too

const results = []
for (const check of checks) {
  if (stopped) results.push([check, 'not run'])
  else if (!existsSync(check)) results.push([check, 'does not exist yet'])
  else {
    console.log(`\n${check}`)
    const start = performance.now(), code = await new Promise(done => { running = spawn(process.execPath, [check, ...words.filter(word => !isCheck(word))], { stdio: 'inherit' }).on('exit', done) })
    results.push([check, code === 0 ? 'passed' : 'failed', `${((performance.now() - start) / 1000).toFixed(1)} s`])
  }
}
console.log('\n' + results.map(([check, ...result]) => `${check.padEnd(longest)}  ${result.join(', ')}`).join('\n'))
process.exitCode = checks.length && results.every(([, result]) => result === 'passed') ? 0 : 1
