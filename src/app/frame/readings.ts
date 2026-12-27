// "Which one can you read?" An old Arabic file can be read in two ways, and only a person sees which one is right.
import type { List } from '../../lib/index.ts'
import { h, withFile, words, type Inside } from '../dom.ts'

const LINES = 3
/** The first lines with Arabic letters, because in all others both readings are the same. */
export async function samplesOf({ sheets }: List): Promise<string[][]> {
  const { rows } = await sheets[0]!.read()
  const foreign = rows.map(row => row.map(text => text.trim()).filter(text => /[^\p{ASCII}]/u.test(text)).slice(0, 2))
  return foreign.filter(row => row.length).slice(0, LINES)
}

export type Way = { list: List; lines: string[][] }
type Acts = { choose(way: number): void; go(): void; again(): void }
export function readingsStep(file: string, ways: Way[], chosen: number, act: Acts): Inside[] {
  const t = words(), { encoding } = t
  return [
    h('div', { class: 'f-intro pad' }, h('h2', { tabindex: -1 }, encoding.h), h('p', {}, ...withFile(encoding.p(`\u2068${file}\u2069`)))),
    h('div', { class: 'f-bars' }, h('div', { class: 'f-ways pad', role: 'radiogroup', 'aria-label': encoding.h },
      ...ways.map(({ lines }, i) => h('label', { class: i === chosen ? 'f-on' : '' },
        h('input', {
          type: 'radio', name: 'f-way', value: i, checked: i === chosen, 'data-key': `way-${i}`, onchange: () => act.choose(i),
        }),
        h('span', { class: 'f-lines', lang: 'ar', dir: 'rtl' },
          ...lines.flatMap(([first = '', second = '']) => [h('span', {}, first), h('span', {}, second)])))))),
    h('div', { class: 'f-steps f-acts pad' },
      h('button', { class: 'button main', 'data-key': 'way-go', onclick: act.go }, encoding.go),
      h('button', { class: 'button', 'data-key': 'way-again', onclick: act.again }, t.columns.again)),
  ]
}
