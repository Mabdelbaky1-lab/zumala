// The settings of the staff card: its style and how it is held, what stands on both sides, and who prints it.
import type { Design, Format, Person, QrCode, Settings } from '../../lib/index.ts'
import { choice, h, words, type Inside } from '../dom.ts'
import type { Bench } from './bench.ts'
import { toWebAddress } from './look-slip.ts'
import { changeSettings, group, hiddenLink, hint, link, partTicks, remarks, styles, ticks, title } from './slip.ts'

const FRONT = [['photo'], ['nameAr', 'firstAr', 'restAr'], ['nameEn', 'firstEn', 'restEn'], ['title'], ['number']]
const BACK = [['found', 'please'], ['address'], ['officePhone']]

export function cardSlip(bench: Bench, person: Person): Inside[] {
  const { store } = bench, { card } = store.doc.settings, t = words().slips.card
  const [front, back] = store.designs().filter(({ kind }) => kind === 'card') as [Design, Design]
  const set = (next: Partial<Settings['card']>): void => changeSettings(store, { card: { ...store.doc.settings.card, ...next } })
  const printer = (exact: boolean, name: string, note: string): HTMLElement => h('label', { class: 'radio' },
    h('input', {
      type: 'radio', name: 'd-printer', checked: (card.exact ?? false) === exact, 'data-key': `printer-${exact}`,
      onchange: () => set({ exact }),
    }), h('b', {}, name), h('small', {}, note))
  return [
    title(t.h, store.view.together ? t.togetherTip : t.tip),
    styles(bench, person, hint(t.alsoSignature)),
    choice<Format>('d-format', t.format, [['upright', t.formats.upright], ['wide', t.formats.wide]],
      front.w > front.h ? 'wide' : 'upright', format => set({ format })),
    group(t.shown, ticks(...partTicks(store, front, FRONT.map((details, i) => [details, t.items[i]!])))),
    group(t.backText,
      ticks(...partTicks(store, back, BACK.map((details, i) => [details, t.backItems[i]!]))),
      hint(t.backFrom, ' ', link('to-look', words().look, () => store.show({ slip: 'look' }))),
      codeOnBack(bench, code => set({ code }))),
    ...remarks(store, ['parts.touch', 'code.small'], 'card'),
    h('hr'),
    group(t.print, h('div', { class: 'd-stack' }, printer(false, t.shop, t.shopNote), printer(true, t.own, t.ownNote))),
    hiddenLink(store, [front, back]),
  ]
}

/** The code for the camera of a phone, and what it means for the office: another back for each card, and details that a finder can read. */
function codeOnBack(bench: Bench, set: (code: QrCode | undefined) => void): HTMLElement {
  const { office, settings: { card: { code } } } = bench.store.doc, t = words().slips.card, isWebMissing = !office.web?.trim()
  return h('div', { class: 'group d-code' },
    choice<QrCode | 'none'>('d-code', t.code,
      [['none', t.codes.none], ['web', t.codes.web, isWebMissing], ['contact', t.codes.contact]], code ?? 'none',
      chosen => set(chosen === 'none' ? undefined : chosen)),
    isWebMissing && link('no-web', t.noWeb, () => toWebAddress(bench)),
    code === 'contact' && hint(t.ownBack, ' ', t.seen))
}
