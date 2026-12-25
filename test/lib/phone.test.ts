// Phone numbers the way people type them, and what a card shows, a phone dials and the checks may call wrong.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { homeOf, readPhone, toDial, type Country, type Phone } from '../../src/lib/phone.ts'

const check = (typed: string, home?: Country, sample?: boolean) => {
  const p = readPhone(typed, home, sample)
  return p.state === 'fine' ? p.show : p.state + (p.by ? ' ' + p.by : '')
}

test('one Saudi number in all the ways people write it', () => {
  for (const typed of [
    '0501234567', '501234567', '050 123 4567', '050-123-4567', '+966501234567', '+966 50 123 4567', '00966501234567',
    '966501234567', '+966 0501234567', '966 050 123 4567', '(+966) 50 1234567', '\u200E+966 50 123 4567\u200F',
  ])
    assert.equal(check(typed), '+966 50 123 4567', typed)
  assert.equal(readPhone('0501234567').dial, '+966501234567')
})

test('one digit too few or too many is found', () => {
  assert.equal(check('050123456'), 'short 1')
  assert.equal(check('+966 50 123 456'), 'short 1')
  assert.equal(check('96650123456'), 'short 1')
  assert.equal(check('05012345678'), 'long 1')
  assert.equal(check('+966 50 123 45'), 'short 2')
  assert.equal(check('011 234 567'), 'short 1')
})

test('landlines, company numbers and extensions are not mistakes', () => {
  assert.equal(check('0112345678'), '+966 11 234 5678')
  assert.equal(readPhone('011 234 5678').kind, 'landline')
  assert.equal(check('920012345'), '9200 12345')
  assert.equal(readPhone('920012345').dial, '920012345')
  assert.equal(check('8001234567'), '800 123 4567')
  for (const typed of ['0112345678 ext 214', '0112345678 x214', '011 234 5678 (ext. 214)', '0112345678 تحويلة ٢١٤']) {
    assert.equal(readPhone(typed).extension, '214', typed)
  }
  assert.equal(check('0112345678 ext 214'), '+966 11 234 5678 ext 214')
})

test('numbers of the neighbours and of the rest of the world', () => {
  const right: [string, string][] = [
    ['+971 50 123 4567', '+971 50 123 4567'],
    ['+97143123456', '+971 4 312 3456'],
    ['0096550123456', '+965 5012 3456'],
    ['+974 3312 3456', '+974 3312 3456'],
    ['+973 36123456', '+973 3612 3456'],
    ['+968 92123456', '+968 9212 3456'],
    ['+201001234567', '+20 10 0123 4567'],
    ['+20 2 23456789', '+20 2 2345 6789'],
    ['+962 7 9012 3456', '+962 7 9012 3456'], ['201001234567', '+20 10 0123 4567'], ['971501234567', '+971 50 123 4567'],
  ]
  for (const [typed, shown] of right) assert.equal(check(typed), shown, typed)
  for (const typed of ['+44 20 7946 0958', '+1 202 555 0143', '0044 20 7946 0958', '+63 917 123 4567', '+91 98765 43210']) {
    assert.equal(check(typed), 'unsure', typed)
  }
  assert.equal(check('+971 50 123 456'), 'short 1')
  assert.equal(check('+20 100 123 456'), 'short 1')
})

test('each country has its own home numbers', () => {
  const home: [Country, string, string][] = [
    ['AE', '0501234567', '+971 50 123 4567'],
    ['AE', '043123456', '+971 4 312 3456'],
    ['KW', '50123456', '+965 5012 3456'],
    ['KW', '22123456', '+965 2212 3456'],
    ['QA', '44123456', '+974 4412 3456'],
    ['BH', '17123456', '+973 1712 3456'],
    ['OM', '96812345', '+968 9681 2345'],
    ['EG', '01001234567', '+20 10 0123 4567'],
    ['EG', '0223456789', '+20 2 2345 6789'],
    ['EG', '034567890', '+20 3 456 7890'],
    ['JO', '0790123456', '+962 7 9012 3456'],
    ['JO', '064601234', '+962 6 460 1234'],
  ]
  for (const [country, typed, shown] of home) assert.equal(check(typed, country), shown, country + ' ' + typed)
  assert.equal(check('0100123456', 'EG'), 'short 1')
  assert.equal(check('5012345', 'KW'), 'short 1')
})

test('when unsure, no circle', () => {
  for (const typed of [
    '2214', '55123456', '0501234567 / 0112345678', 'ask reception', '0301234567', '16123', '+966 3 123 4567', '700123', '+',
    '—',
  ])
    assert.equal(check(typed), 'unsure', typed)
})

test('a number that Excel destroyed is named, never guessed', () => {
  for (const typed of ['9.66E+11', '9.66501E+11', '5.01235E+08', '9,66E+11', '٩.٦٦E+11', '########']) {
    assert.equal(check(typed), 'damaged', typed)
  }
})

test('an example number is right in our own sample and has a name everywhere else, and its length is checked in both', () => {
  for (const typed of ['+966 00 123 4518', '+971 00 123 4518', '+965 0012 3456']) {
    assert.deepEqual([check(typed), check(typed, 'SA', true)], ['example', typed])
  }
  assert.equal(check('966001234518'), 'example', 'without the plus')
  for (const sample of [false, true]) {
    assert.deepEqual([check('+966 00 123 456', 'SA', sample), check('+966 00 123 45678', 'SA', sample)], ['short 1', 'long 1'])
  }
  const typed = '+966 00 123 4518 ext 7', { state, ...own } = readPhone(typed), { state: right, ...ours } = readPhone(typed, 'SA', true)
  assert.deepEqual([state, right], ['example', 'fine'])
  assert.deepEqual(own, ours, 'it is printed and dialled as it was typed, like in the sample')
  for (const typed of ['0501234567', '0112345678', '920012345', '+44 20 7946 0958']) {
    assert.deepEqual(readPhone(typed), readPhone(typed, 'SA', true), typed)
  }
})

test('digits stay as they were typed', () => {
  const phone: Phone = readPhone('٠٥٠١٢٣٤٥٦٧')
  assert.deepEqual([phone.state, phone.show, phone.dial], ['fine', '٠٥٠١٢٣٤٥٦٧', '+966501234567'])
})

test('what a phone dials: never the extension, and never two numbers in one', () => {
  const cases: [string, string | undefined][] = [
    ['+966 11 234 5678 ext 214', '+966112345678'],
    ['+966 00 123 4567 تحويلة 1234', '+966001234567'],
    ['+44 20 7946 0958', '+442079460958'],
    ['9200 12345', '920012345'],
    ['٠٥٠١٢٣٤٥٦٧', '0501234567'],
    ['+966 ٠٥٠ ١٢٣ ٤٥٦٧', '+966501234567'],
    ['0501234567 / 0112345678', undefined],
    ['ask reception', undefined],
    ['214', undefined],
    ['', undefined],
  ]
  for (const [shown, dialled] of cases) assert.equal(toDial(shown), dialled, shown)
})

test('the home country follows from the list', () => {
  assert.equal(homeOf(['0501234567', '0112345678', '+971501234567']), 'SA')
  assert.equal(homeOf(['01001234567', '01112345678']), 'EG')
  assert.equal(homeOf(['+97450123456', '55123456']), 'QA')
  assert.equal(homeOf(['0790123456']), 'JO')
  assert.equal(homeOf(['+971 00 123 4567', '+971 00 123 4568']), 'AE', 'example numbers have a country too')
  assert.equal(homeOf([]), 'SA')
})
