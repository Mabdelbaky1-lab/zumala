// The clipboard, with a page that behaves like Safari: it asks "beforecopy" first, and copies nothing when nobody answers.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { copy } from '../../src/lib/browser.ts'

type Listener = (event: Event) => void
function pageOf(command: (tell: (type: string, event: object) => void) => boolean): { listeners: Map<string, Set<Listener>> } {
  const listeners = new Map<string, Set<Listener>>()
  const tell = (type: string, event: object): void => { for (const act of [...listeners.get(type) ?? []]) act(event as Event) }
  Object.assign(globalThis, { document: {
    addEventListener: (type: string, act: Listener) => { listeners.set(type, (listeners.get(type) ?? new Set()).add(act)) },
    removeEventListener: (type: string, act: Listener) => { listeners.get(type)?.delete(act) },
    execCommand: () => command(tell),
  } })
  return { listeners }
}
const SIGNATURE = { html: '<table></table>', text: 'Huda Al-Warraq' }

test('Safari copies the signature, because somebody answers its question', () => {
  const taken: Record<string, string> = {}
  const { listeners } = pageOf(tell => {
    let isAnswered = false, isOurs = false
    tell('beforecopy', { preventDefault: () => { isAnswered = true } })
    if (!isAnswered) return false
    tell('copy', { clipboardData: { setData: (type: string, data: string) => { taken[type] = data } }, preventDefault: () => { isOurs = true } })
    return isOurs
  })
  assert.equal(copy(SIGNATURE), true)
  assert.deepEqual(taken, { 'text/html': SIGNATURE.html, 'text/plain': SIGNATURE.text })
  assert.deepEqual([...listeners.values()].map(({ size }) => size), [0, 0], 'afterwards the page copies as every page does')
})

test('what counts is whether the browser has come for the words, not what it says', () => {
  pageOf(tell => { tell('copy', { clipboardData: { setData() {} }, preventDefault() {} }); return false }) // the iPhone
  assert.equal(copy(SIGNATURE), true)
  pageOf(() => true)
  assert.equal(copy(SIGNATURE), false)
  const { listeners } = pageOf(() => { throw new Error('refused') })
  assert.throws(() => copy(SIGNATURE))
  assert.ok([...listeners.values()].every(({ size }) => !size))
})
