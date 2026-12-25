import assert from 'node:assert/strict'

/** One for each form that Arabic has for a number. */
export const NUMBERS = [0, 1, 2, 3, 11, 100]

/** Every text of a language with its place in texts.ts. A text with values is said with every number. */
export function textsOf(value: unknown, place = ''): [string, string][] {
  if (typeof value === 'string') return [[place, value]]
  if (typeof value === 'function')
    return NUMBERS.flatMap(n => textsOf((value as (...values: unknown[]) => unknown)(n, 86, 54, false), `${place}(${n})`))
  assert.ok(typeof value === 'object' && value !== null, `${place} is no text`)
  return Object.entries(value).flatMap(([key, inside]) => textsOf(inside, place ? `${place}.${key}` : key))
}
