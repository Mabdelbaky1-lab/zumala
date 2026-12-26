// What stands in the form of somebody new, and what of a form goes into the list.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hasName, newPerson, tidyForm } from '../../../src/app/frame/person-form.ts'
import { SAMPLE_PEOPLE } from '../../../src/lib/index.ts'

test('somebody new gets the next number and the ending of the addresses, and the name that was looked for', () => {
  assert.deepEqual(newPerson(SAMPLE_PEOPLE), { number: '0131', email: '@example.com' })
  assert.deepEqual(newPerson(SAMPLE_PEOPLE, ' أمل الزجاج '), { nameAr: 'أمل الزجاج', number: '0131', email: '@example.com' })
  assert.equal(newPerson(SAMPLE_PEOPLE, 'Amal').nameEn, 'Amal')
  assert.deepEqual(newPerson([], '0999'), {}, 'a number that was looked for is no name')
})

test('what stays empty is not kept, and the ending of an address alone is no address', () => {
  const draft = { nameEn: ' Amal Al-Zajjaj ', titleEn: ' ', number: '0131', email: '@example.com', smaller: false }
  assert.deepEqual(tidyForm(draft, 'p31'), { id: 'p31', nameEn: 'Amal Al-Zajjaj', number: '0131' })
  assert.deepEqual(tidyForm({ nameAr: 'أمل', version: 'ar', smaller: true, right: { 'phone.short': '1' } }, 'p31'),
    { id: 'p31', nameAr: 'أمل', version: 'ar', smaller: true, right: { 'phone.short': '1' } })
})

test('a name in one language is enough, and blanks are none', () => {
  assert.deepEqual([{ nameEn: 'Amal' }, { nameAr: 'أمل' }, { nameEn: '  ' }, { number: '0131' }].map(hasName), [true, true, false, false])
})
