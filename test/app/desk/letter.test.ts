// The letter around a signature, and what a dark mail program makes of it. The frame itself is tested in test/browser/desk.mjs.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { contrast } from '../../../src/lib/index.ts'
import { darkened, letterOf } from '../../../src/app/desk/letter.ts'
import { TEXTS } from '../../../src/app/texts.ts'

test('only the sample office speaks of car park shades', () => {
  for (const t of [TEXTS.en, TEXTS.ar]) {
    assert.deepEqual(letterOf(t, true), { subject: t.subject, lines: t.letter })
    const own = letterOf(t, false)
    assert.notEqual(own.subject, t.subject)
    assert.equal(own.lines.length, 3)
  }
})

test('every word stays readable on the dark ground', () => {
  const inks = ['#17212b', '#1c50a8', '#8a3b2b', '#51606b', '#000000', '#e3a51d']
  const html = inks.map(ink => `<td style="padding:0;color:${ink}">x</td>`).join('')
  const shown = [...darkened(html).matchAll(/color:(#[0-9a-f]{6})/g)].map(([, ink]) => ink!)
  assert.equal(shown.length, inks.length)
  for (const ink of shown) assert.ok(contrast(ink, '#1a1e23') >= 6, ink)
  assert.equal(shown[5], '#e3a51d', 'a colour that is bright enough stays')
})

test('a light ground gets dark, a black one is lifted, and the colour of the company stays', () => {
  const html = '<td bgcolor="#f4f6f7" style="background-color:#f4f6f7"><td bgcolor="#0a0c10"><td style="background:#1c50a8">'
  assert.match(darkened(html), /^<td bgcolor="#3a4149" style="background-color:#3a4149"><td bgcolor="#(?!0a0c10)[0-9a-f]{6}"><td style="background:#1c50a8">$/)
})
