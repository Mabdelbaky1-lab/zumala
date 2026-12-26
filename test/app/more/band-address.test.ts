// The address of a band comes from strangers and goes through all kinds of programs before somebody opens it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addressOf, LONGEST, nameIn } from '../../../src/app/more/band-address.ts'

const PAGE = 'https://example.com/zumala/?lang=en#letters=Huda'
const openedWith = (name: string): string | undefined => nameIn(new URL(addressOf(PAGE, 'ar', name)).hash)

test('the name in an address is the name that somebody typed', () => {
  for (const name of ['نورة', 'هدى الوراق', 'Huda Al-Warraq', 'Zoë O’Neil', 'a=b&c#d?e%20f', '100 %', '<img src=x onerror=alert(1)>', ''])
    assert.equal(openedWith(name), name)
})

test('the address is plain letters, so no chat cuts it off, and opens the page in the language of the friend', () => {
  assert.equal(addressOf(PAGE, 'ar', 'نورة'), 'https://example.com/zumala/?lang=ar#letters=%D9%86%D9%88%D8%B1%D8%A9')
  assert.match(addressOf(PAGE, 'en', 'هدى الوراق'), /^[\x21-\x7e]+$/)
})

test('only the address of the letters opens them', () => {
  for (const hash of ['', '#', '#desk', '#letter', '#lettersx=Huda', '#a=letters', '#Letters']) assert.equal(nameIn(hash), undefined, hash)
  assert.equal(nameIn('#letters'), '')
  assert.equal(nameIn('#letters='), '')
  assert.equal(nameIn('#letters=نورة'), 'نورة', 'a browser may show the letters themselves')
})

test('whatever a stranger writes there is short, can be seen, and stops nothing', () => {
  assert.equal(nameIn('#letters=%'), '', 'cut in the middle of a letter')
  assert.equal(nameIn('#letters=%D9%86%D9'), '')
  assert.equal(nameIn(`#letters=${'م'.repeat(100_000)}`)!.length, LONGEST)
  assert.equal(nameIn('#letters=%E2%80%AEHuda%00%0A%E2%81%A6'), 'Huda', 'nothing turns the text around, and no line breaks')
  const half = 'م'.repeat(LONGEST - 1) + '🧵'
  assert.equal(openedWith(half), 'م'.repeat(LONGEST - 1), 'no half of a sign: it has no address')
})
