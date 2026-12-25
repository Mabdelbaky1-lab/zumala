// Drives the engine of Safari on a Mac, with the same commands as chrome.mjs. Needs swiftc, which comes with Xcode.
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, renameSync, statSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

const path = name => fileURLToPath(new URL(name, import.meta.url))

export async function webkit() {
  const source = path('webkit.swift'), program = path('../dist-proof/webkit'), cache = path('../dist-proof/swift/')
  mkdirSync(cache, { recursive: true })
  if (!existsSync(program) || statSync(program).mtimeMs < statSync(source).mtimeMs) {
    const fresh = `${program}-${process.pid}` // under a name of its own until it is complete: several checks may start beside each other
    execFileSync('swiftc', ['-O', '-module-cache-path', cache, source, '-o', fresh], { env: { ...process.env, TMPDIR: cache } })
    renameSync(fresh, program)
  }
  const child = spawn(program, { stdio: ['pipe', 'pipe', 'ignore'] }), waiting = []
  createInterface({ input: child.stdout }).on('line', line => {
    const { value, error } = JSON.parse(line), { done, failed } = waiting.shift()
    error ? failed(new Error(error)) : done(value)
  })
  const gone = () => {
    for (const { failed } of waiting.splice(0)) failed(new Error('The program for the engine of Safari has ended before it was done'))
  }
  child.on('error', gone)
  child.on('exit', gone)
  child.stdin.on('error', gone)
  const tell = command => new Promise((done, failed) => {
    waiting.push({ done, failed })
    child.stdin.write(JSON.stringify(command) + '\n')
  })
  return {
    async page(address, { w = 1200, h = 900, scale = 1 } = {}) {
      let pixels
      const size = (width, height, scale = 1) => {
        pixels = Math.ceil(width) * scale
        return tell({ do: 'size', w: Math.ceil(width), h: Math.ceil(height) })
      }
      await size(w, h, scale)
      await tell({ do: 'open', address })
      // As text, because Swift gives the parts of an object back in any order
      const run = async code => JSON.parse(await tell({ do: 'run', code: `return JSON.stringify(await (${code})) ?? null` })) ?? undefined
      return { log: [], asked: [], size, run, photo: async () => Buffer.from(await tell({ do: 'photo', pixels }), 'base64') }
    },
    close: () => new Promise(done => { child.on('exit', done); child.stdin.end() }),
  }
}
