import assert from 'node:assert/strict'

/** One for each form that Arabic has for a number. */
export const NUMBERS = [0, 1, 2, 3, 11, 100]

/** Every text of a language with its place in texts.ts. A text with values is said with every number, in the first place and behind it. */
export function textsOf(value: unknown, place = ''): [string, string][] {
  if (typeof value === 'string') return [[place, value]]
  if (typeof value === 'function')
    return NUMBERS.flatMap(n => [[n, 86, 54, false], [86, n, n, true]]).flatMap(values => textsOf(value(...values), `${place}(${values})`))
  assert.ok(typeof value === 'object' && value !== null, `${place} is no text`)
  return Object.entries(value).flatMap(([key, inside]) => textsOf(inside, place ? `${place}.${key}` : key))
}
