// The slip of one part of a piece: its size, place, colour and words. Whatever is changed here holds for everybody.
import {
  ADJUSTED, changeOf, changeWords, designsOf, FIELDS, frameOf, moved, pagesOf, partName, resized,
  type Change, type Field, type Panel, type Person, type Phrase, type Settings,
} from '../../lib/index.ts'
import type { Store } from '../contract.ts'
import { choice, h, icon, words, type Inside } from '../dom.ts'
import { OPEN } from '../open.ts'
import type { Bench } from './bench.ts'
import { chosenPanel, pieceOf, withPart, type Piece } from './grip.ts'
import { group, hint, languageIn, link, remarks, showParts, usually } from './slip.ts'

export function partSlip(bench: Bench, person: Person): Inside[] {
  const { store, others } = bench
  const panel = chosenPanel(store, person)!, piece = pieceOf(store, person)!, { design } = piece, { id } = panel
  const { lang } = store.view, { settings, people } = store.doc, t = words().slips.part, change = changeOf(settings, design, id)
  const to = (next?: Change): void => store.change({ settings: withPart(store, piece, id, next) })
  const can = (offer: Panel['offers'][number]): boolean => panel.offers.includes(offer)
  const kind = design.kind as 'card' | 'greeting' | 'certificate', isLogo = panel.item.kind === 'image'
  const back = kind === 'certificate' ? OPEN.certificate && t.backCertificate : kind === 'greeting' ? t.backGreeting : t.back
  const holds = kind === 'certificate' ? OPEN.certificate && t.allCertificates
    : (kind === 'greeting' ? t.allGreetings : t.all)(people.length)
  return [
    h('button', { class: 'd-back', 'data-key': 'back', onclick: () => store.show({ part: undefined }) },
      icon('back'), h('span', { class: 'link' }, back)),
    h('header', {}, h('h2', {}, partName(id, lang, true)),
      source(panel, store, field => others.frame().openPerson(person.id, field))),
    can('words') && ownWords(bench, piece, panel),
    h('div', { class: 'd-pairs' },
      can('size') && sizeOf(store, person, piece, panel, isLogo ? words().slips.crop.width : t.size),
      can('colour') && colours(panel, change, color => to({ ...change, color })),
      can('place') && panel.free.top && stepper('top', t.fromTop, panel.top, panel,
        by => step(0, by), to),
      can('place') && panel.free.side && stepper(
        'side', { right: t.fromRight, left: t.fromLeft, middle: t.fromMiddle }[panel.from], panel.side, panel,
        by => step(panel.from === 'right' ? -by : by, 0), to)),
    panel.item.kind === 'text' && panel.item.wish && hint(ADJUSTED[lang]),
    can('place') && hint(panel.unit === 'px' ? t.keysPx : t.keys),
    panel.pair !== undefined && pair(panel, change, to),
    kind === 'card' && /^(name|first|rest)/.test(id) && h('div', { class: 'group' },
      choice('d-long', t.long, [['two', t.longs[0]!], ['one', t.longs[1]!]], change?.oneLine ? 'one' : 'two',
        lines => to({ ...change, oneLine: lines === 'one' })),
      hint(t.least)),
    ...remarks(store, ['parts.touch', 'words.long'], kind),
    h('hr'),
    h('p', { class: 'd-ends' },
      can('off') && link('hide', t.hide, () => showParts(store, design, [id], false)),
      change && link('reset', t.reset, () => to())),
    hint(holds || ''),
  ]

  /** Nothing when the part stands at its edge already. */
  function step(dx: number, dy: number): Change | undefined {
    const next = moved(panel, piece.page, change, dx, dy)
    return next.dx === (change?.dx ?? 0) && next.dy === (change?.dy ?? 0) ? undefined : next
  }
}

const fieldOf = ({ item }: Panel): Field | undefined => {
  const [first] = item.kind === 'text' ? item.fields : []
  return FIELDS.find(field => field === first?.replace(/^(first|rest|initial)(?=Ar|En)/, 'name'))
}

/** Where the words come from that cannot be typed here. */
function source(panel: Panel, store: Store, edit: (field: Field) => void): HTMLElement | false {
  const t = words(), look = link('to-look', t.look, () => store.show({ slip: 'look' })), field = fieldOf(panel), { item } = panel
  if (field) return hint(t.slips.part.fromList, ' ', link('edit', t.edit, () => edit(field)))
  if (panel.id === 'logo') return hint(t.slips.part.logoFrom, ' ', look)
  return item.kind === 'text' && /^(office|address|web)/.test(item.fields[0] ?? '') && hint(t.slips.card.backFrom, ' ', look)
}

/** Words that are the same for everybody. They stay with their occasion, or with the kind of the certificate. */
function ownWords(bench: Bench, { design }: Piece, { item }: Panel): HTMLElement | false {
  const kind = design.kind as 'card' | 'greeting' | 'certificate', phrase = item.kind === 'text' ? item.fields[0] as Phrase : undefined
  if (!phrase || !(phrase in design.texts)) return false
  const { store } = bench, { settings } = store.doc, lang = languageIn(phrase)
  const place = { card: 'card', greeting: `greeting.${store.coming().day}`, certificate: `certificate.${settings.certificate.kind}` }[kind]
  const given = {
    class: 'input', 'data-key': 'words', lang, dir: lang === 'ar' ? 'rtl' : 'ltr',
    value: settings.texts[place]?.[phrase] ?? design.texts[phrase] ?? '',
    ...usually(bench, text => store.change({ settings: changeWords(store.doc.settings, kind, { [phrase]: text }) })),
  }
  return h('label', { class: 'field' }, words().slips.greeting.words,
    /^(before|after)/.test(phrase) ? h('textarea', { ...given, rows: 4 }) : h('input', given))
}

function colours(panel: Panel, change: Change | undefined, act: (role: Panel['colours'][number]['role']) => void): HTMLElement {
  const t = words().slips.part, { item } = panel, now = item.kind === 'text' ? item.color : item.kind === 'shape' ? item.fill : undefined
  const chosen = panel.colours.find(({ role }) => role === change?.color) ?? panel.colours.find(({ shown }) => shown === now)
  return h('fieldset', { class: 'field' }, h('legend', {}, t.colour),
    h('div', { class: 'colours' }, ...panel.colours.map(({ role, shown }, i) => h('label', {},
      h('input', {
        type: 'radio', name: 'd-ink', value: role, checked: role === chosen?.role, 'aria-label': t.inks[i], 'data-key': `ink-${role}`,
        onchange: () => act(role),
      }),
      h('i', { style: `background: ${shown}` })))))
}

// ---- numbers

/** 18, 48.0, 16.5: no more than anybody can see. */
const shown = (n: number, unit: Panel['unit']): string => (unit === 'mm' ? n.toFixed(1) : String(+n.toFixed(1)))
/** The number that somebody has typed, also with the digits of an Arabic keyboard. */
function numberIn(text: string): number {
  const latin = text.replace(/[\u0660-\u0669]/g, digit => String(digit.charCodeAt(0) - 0x660))
  return parseFloat(latin.replace(/[\u066b,]/, '.').replace(/^[^\d.-]+/, ''))
}

/** A number with a button at both sides. change: what comes out when it grows by so much, or nothing when nothing would happen. */
function stepper(
  key: string, label: string, value: number, { unit: of, placeStep }: Panel,
  change: (by: number) => Change | undefined, act: (change: Change) => void,
): HTMLElement {
  const unit = of === 'px' ? 'px' : 'mm' // letters have their size in points, but never their place
  return numberBox(key, label, `${shown(value, unit)}\u00a0${words().slips.part.units[unit]}`,
    [change(-placeStep), change(placeStep)], act, typed => change(typed - value))
}

function numberBox(
  key: string, label: string, text: string, [less, more]: [Change | undefined, Change | undefined], act: (change: Change) => void,
  typed: (n: number) => Change | undefined,
): HTMLElement {
  const t = words().slips.part, id = `d-${key}`
  const button = (sign: string, name: string, change: Change | undefined): HTMLElement =>
    h('button', { 'aria-label': name, 'data-key': `${key}${sign}`, disabled: !change, onclick: () => change && act(change) }, sign)
  return h('div', { class: 'field' },
    h('label', { for: id }, label),
    h('div', { class: 'stepper' },
      button('−', t.less(label), less),
      h('input', {
        id, value: text, autocomplete: 'off', inputmode: 'decimal', 'data-key': key, onchange: event => {
          const field = event.currentTarget as HTMLInputElement, n = numberIn(field.value), next = Number.isFinite(n) ? typed(n) : undefined
          if (next) act(next)
          else field.value = text
        },
      }),
      button('+', t.more(label), more)))
}

/**
 * The size of a part. Where a long word has no room, larger letters would change nothing. Such a size is passed over, and when there is
 * no other one, the button is grey and says why.
 */
function sizeOf(store: Store, person: Person, piece: Piece, panel: Panel, label: string): HTMLElement {
  const { settings, office, people } = store.doc, before = changeOf(settings, piece.design, panel.id), t = words().slips.part
  const act = (change: Change): void => store.change({ settings: withPart(store, piece, panel.id, change) })
  const place = (now: Settings): string => {
    const designs = designsOf(now, office, people).filter(({ kind, part }) => kind === piece.design.kind && part === piece.design.part)
      .map(({ only: _, ...design }) => design)
    const page = pagesOf(person, { ...store.job(), designs })[0]?.page, box = page && frameOf(page, panel.id)
    return box ? Object.values(box).map(n => n.toFixed(2)).join() : ''
  }
  const now = place(settings)
  const next = (by: number): Change | undefined => {
    for (let n = 1, last = before?.scale ?? 1; n <= 200; n++) {
      const change = resized(panel, before, panel.size + n * by)
      if (change.scale === last) return undefined // the limit
      last = change.scale!
      if (place(withPart(store, piece, panel.id, change)) !== now) return change
    }
    return undefined
  }
  const more = next(panel.sizeStep), text = `${shown(panel.size, panel.unit)}\u00a0${t.units[panel.unit]}`
  const box = numberBox('size', label, text, [next(-panel.sizeStep), more], act, n => (n > 0 ? resized(panel, before, n) : undefined))
  if (!more && panel.item.kind === 'text') box.append(h('small', {}, t.full))
  return box
}

/** An Arabic line beside its English twin. The eye should see one size: the number says how much larger the Arabic letters are for that. */
function pair(panel: Panel, change: Change | undefined, to: (change: Change) => void): HTMLElement {
  const t = words().slips.part, now = Math.round(panel.pair!), { scale = 1, ...rest } = change ?? {}
  const usual = panel.pair! / scale // at the start, and in the middle of the slider
  return group(t.pair,
    h('div', { class: 'd-slider' },
      h('input', {
        type: 'range', min: Math.round(usual * 0.7), max: Math.round(usual * 1.3), value: now, 'data-key': 'pair',
        'aria-label': t.pair, 'aria-valuetext': `${now} %`,
        oninput: event => to(resized(panel, change, (panel.size * Number((event.currentTarget as HTMLInputElement).value)) / panel.pair!)),
      }), h('bdi', { dir: 'ltr' }, `${now}%`)),
    hint(t.pairNote, ' ', scale !== 1 && link('auto', t.auto, () => to(rest))))
}
