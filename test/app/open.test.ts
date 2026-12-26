// A part that is switched off in open.ts is gone: nothing of it goes out, and no word of the page leads to it or speaks of it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import type { More } from '../../src/app/contract.ts'
import { OPEN } from '../../src/app/open.ts'
import { createStore, FIRST_VIEW } from '../../src/app/store.ts'
import type { TEXTS } from '../../src/app/texts.ts'
import { pagesOf } from '../../src/lib/index.ts'
import { paper } from '../lib/kit.ts'
import { textsOf } from './every-text.ts'
import { SAMPLE } from './sample.ts'

type Part = keyof typeof OPEN
/** The words and the calls that lead to each part, outside its own folder. */
const LEADS: Record<Part, { words: string[]; calls: (keyof More)[] }> = {
  certificate: {
    words: [
      'tabs.certificate', 'captions.certificate', 'pictureOf.certificate', 'slips.certificate', 'part.backCertificate', 'part.allCertificates',
      'handout.certificates', 'ready.certificates',
    ],
    calls: ['certificateSlip'],
  },
  letters: { words: ['menuItems.letters', 'ribbon.open', 'ribbon.label', 'also.poster'], calls: ['letters'] },
  signaturePicture: {
    words: ['picture', 'pictures', 'folderWhy', 'folder', 'folderNone', 'folderSave', 'folderSeen'].map(name => `signature.${name}`),
    calls: ['signaturePicture'],
  },
  calendar: { words: ['greeting.calendar'], calls: ['calendar'] },
}
const parts = Object.keys(OPEN) as Part[]

/** Everything of the page that leads to a part without asking its switch. files: name → code. */
function unasked(files: Map<string, string>): string[] {
  return parts.flatMap(part => {
    const { words, calls } = LEADS[part]
    const leads = new RegExp([...words.map(word => `\\b${word.replace('.', '\\.')}\\b`), ...calls.map(call => `\\.${call}\\(`)].join('|'))
    return [...files]
      .filter(([, code]) => leads.test(code) && !code.includes(`OPEN.${part}`))
      .map(([name, code]) => `${name}: ${leads.exec(code)![0]} without OPEN.${part}`)
  })
}

test('without certificates nobody has one, on the page and in the files', () => {
  const store = createStore(
    {
      doc: { ...SAMPLE, settings: { ...SAMPLE.settings, certificate: { ...SAMPLE.settings.certificate, people: ['p2'] } } },
      view: { lang: 'en', ...FIRST_VIEW },
      pictures: new Map(),
    },
    paper,
  )
  const huda = store.doc.people[1]!
  const there = () =>
    [store.pages(huda), pagesOf(huda, store.job())].map(pages => pages.some(({ design }) => design.kind === 'certificate'))
  assert.deepEqual(there(), [true, true])
  OPEN.certificate = false
  store.change({ office: { ...store.doc.office, web: 'www.ghaima.example' } })
  assert.deepEqual(there(), [false, false])
  OPEN.certificate = true
})

test('whatever leads to a part asks its switch', () => {
  const folder = new URL('../../src/app/', import.meta.url), own = /^(contract|open|texts)\.ts$|^more\//
  const files = readdirSync(folder, { recursive: true }).filter(name => name.endsWith('.ts') && !own.test(name))
  assert.deepEqual(unasked(new Map(files.map(name => [name, readFileSync(new URL(name, folder), 'utf8')]))), [])

  // the same check on lines that forget it, one for each way
  for (const part of parts) {
    const { words, calls } = LEADS[part]
    const lines = [...words.map(word => `h('p', {}, words().${word})`), ...calls.map(call => `others.more().${call}(place)`)]
    for (const line of lines) {
      assert.equal(unasked(new Map([['desk/index.ts', line]])).length, 1, `${line} is not noticed`)
      assert.deepEqual(unasked(new Map([['desk/index.ts', `if (OPEN.${part}) ${line}`]])), [])
    }
  }
})

test('no sentence speaks of a part that is switched off', async () => {
  const speaks: [Part, RegExp][] = [
    ['certificate', /certificate|شهاد/i],
    ['letters', /the letters$|poster|الحروف$|لوحة/i],
    ['signaturePicture', /public folder|مجلد عام/i],
    ['calendar', /my calendar|إلى التقويم/i],
  ]
  for (const [part, form] of speaks) {
    OPEN[part] = false
    const without = await import(`../../src/app/texts.ts?without=${part}`) as { TEXTS: typeof TEXTS }
    OPEN[part] = true
    for (const texts of Object.values(without.TEXTS)) {
      const said = textsOf(texts).filter(([place, text]) =>
        form.test(text)
          && !/^(sheets\.letters|slips\.(certificate|crop))\./.test(place)
          && !LEADS[part].words.some(word => place.includes(word)))
      assert.deepEqual(said, [], `with ${part} switched off`)
    }
  }
})
