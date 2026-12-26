// The settings of the staff card: what stands on both sides, and who prints it.
import type { Settings } from '../../lib/index.ts'
import { h, words, type Inside } from '../dom.ts'
import type { Bench } from './bench.ts'
import { changeSettings, group, hiddenLink, hint, link, partTicks, remarks, ticks, title } from './slip.ts'

const FRONT = [['photo'], ['nameAr', 'firstAr', 'restAr'], ['nameEn', 'firstEn', 'restEn'], ['title'], ['number']]
const BACK = [['found', 'please'], ['address'], ['officePhone']]

export function cardSlip({ store }: Bench): Inside[] {
  const t = words().slips.card, { card } = store.doc.settings
  const [front, back] = store.designs().filter(({ kind }) => kind === 'card') as [ReturnType<typeof store.designs>[0], ReturnType<typeof store.designs>[0]]
  const printer = (exact: boolean, name: string, note: string): HTMLElement => h('label', { class: 'radio' },
    h('input', {
      type: 'radio', name: 'd-printer', checked: (card.exact ?? false) === exact, 'data-key': `printer-${exact}`,
      onchange: () => changeSettings(store, { card: { ...store.doc.settings.card, exact } satisfies Settings['card'] }),
    }), h('b', {}, name), h('small', {}, note))
  return [
    title(t.h, store.view.together ? t.togetherTip : t.tip),
    group(t.shown, ticks(...partTicks(store, front, FRONT.map((details, i) => [details, t.items[i]!])))),
    group(t.backText,
      ticks(...partTicks(store, back, BACK.map((details, i) => [details, t.backItems[i]!]))),
      hint(t.backFrom, ' ', link('to-look', words().look, () => store.show({ slip: 'look' })))),
    ...remarks(store, ['parts.touch'], 'card'),
    h('hr'),
    group(t.print, h('div', { class: 'd-stack' }, printer(false, t.shop, t.shopNote), printer(true, t.own, t.ownNote))),
    hiddenLink(store, [front, back]),
  ]
}
