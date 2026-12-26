// The settings of the greeting: for which day, how it looks, what it says.
import {
  changeWords, greetingWords, inDays, loadFonts, LOOKS, MOON, occasionOf, occasionsFrom, today, written,
  type Coming, type Person, type Phrase, type Phrases, type Settings,
} from '../../lib/index.ts'
import { choice, h, marker, words, type Inside } from '../dom.ts'
import { OPEN } from '../open.ts'
import type { Bench } from './bench.ts'
import {
  button, changeSettings, comma, field, group, hiddenLink, hint, languageIn, languages, link, partTicks, remarks, tick, tiles, title, toggle, wouldBe,
} from './slip.ts'

const DATE = 'd-date' // the field for another date is open

export function greetingSlip(bench: Bench, person: Person): Inside[] {
  const { store } = bench, { lang, together } = store.view, { settings } = store.doc, { greeting } = settings, t = words().slips.greeting
  const design = store.designs().find(({ kind, part }) => kind === 'greeting' && part === greeting.shape)!
  const set = (next: Partial<Settings['greeting']>): void =>
    changeSettings(store, { greeting: { ...store.doc.settings.greeting, ...next } })
  const looks = LOOKS.greeting.map(({ id, name }) => [
    id, name[lang], wouldBe(bench, `greeting-${id}`, person, { ...settings, greeting: { ...greeting, look: id } }, SQUARE, 66),
  ] as const)
  const isOfTheDay = greeting.dayColours ?? design.dayColours ?? false
  return [
    title(t.h, together ? t.togetherTip : t.tip),
    occasions(bench, person, set),
    tiles('d-greeting', t.look, 'four', looks, design.id, look => set({ look })),
    phrases(bench, design.version, design.layers),
    ...remarks(store, ['words.long', 'parts.touch'], 'greeting'),
    h('div', { class: 'group' },
      choice('d-colours', t.colours, [['ours', t.ours], ['day', t.ofTheDay]], isOfTheDay ? 'day' : 'ours', of => set({ dayColours: of === 'day' })),
      h('div', { class: 'ticks' },
        tick('hand', t.hand, greeting.hand ?? false, async hand => {
          if (hand) await loadFonts(true)
          set({ hand })
        }),
        ...partTicks(store, design, [[['photo'], t.photo]]))),
    h('div', { class: 'group' },
      choice('d-shape', t.shape, [['square', t.shapes.square], ['upright', t.shapes.upright]], greeting.shape, shape => set({ shape })),
      hint(t.shapeNote)),
    languages(store, 'greeting', t.namesIn),
    hiddenLink(store, [design]),
  ]
}
const SQUARE = { kind: 'greeting', part: 'square' } as const

/** The five days in the order in which they come, each with the picture that this person would get. */
function occasions(bench: Bench, person: Person, set: (next: Partial<Settings['greeting']>) => void): HTMLElement {
  const { store, others, unfolded } = bench, { lang } = store.view, { settings } = store.doc, { greeting } = settings
  const t = words().slips.greeting, coming = store.coming(), next = occasionOf({ ...settings, greeting: { ...greeting, day: undefined } }).day
  const row = ({ day, date, inDays: n }: Coming): HTMLElement => {
    const said = h('span', { class: 'd-day' },
      h('b', {}, t.occasions[day]), h('small', {}, written(date, lang, 'short'), comma(lang), inDays(n)[lang]))
    if (day === coming.day) marker(said)
    return h('label', {},
      h('input', {
        type: 'radio', name: 'd-day', value: day, checked: day === coming.day, 'data-key': `day-${day}`,
        // The next one is no choice: when it is over, the one after it takes its place
        onchange: () => { unfolded.delete(DATE); set({ day: day === next ? undefined : day }) },
      }),
      wouldBe(bench, `day-${day}`, person, { ...settings, greeting: { ...greeting, day } }, SQUARE, 40), said)
  }
  return group(t.occasion,
    h('div', { class: 'd-days' }, ...occasionsFrom(today(), greeting.dates).map(row)),
    ...dateOf(bench, coming, set),
    OPEN.calendar && button('calendar', 'day', t.calendar, () => others.more().calendar()))
}

/** Ramadan and both Eids begin when the moon is seen, so the office can put in their date. */
function dateOf(bench: Bench, coming: Coming, set: (next: Partial<Settings['greeting']>) => void): Inside[] {
  const { store, unfolded } = bench, { day, expected } = coming, { [day]: own, ...others } = store.doc.settings.greeting.dates ?? {}
  const t = words().slips.greeting
  if (!expected && own) return [link('date-back', t.dateBack, () => { unfolded.delete(DATE); set({ dates: others }) })]
  if (!expected) return []
  const away = (days: number): string => new Date(Date.parse(coming.date) + days * 86_400_000).toISOString().slice(0, 10)
  return [
    hint(MOON[store.view.lang], ' ', toggle(bench, DATE, t.dateChange)),
    unfolded.has(DATE) && h('input', {
      class: 'input', type: 'date', 'data-key': 'date', 'aria-label': t.dateChange, value: coming.date, min: away(-3), max: away(3),
      onchange: event => {
        const field = event.currentTarget as HTMLInputElement
        if (field.value && field.validity.valid && field.value !== coming.date) set({ dates: { ...others, [day]: field.value } })
      },
    }),
  ]
}

/** Two lines: the greeting in both languages, or the greeting and the wish below it. */
function phrases(bench: Bench, version: 'both' | 'ar' | 'en', layers: { id: string; when?: string }[]): HTMLElement {
  const { store, redraw } = bench, { day } = store.coming(), t = words().slips.greeting
  const own = store.doc.settings.texts[`greeting.${day}`] ?? {}, usual = greetingWords(day), second = greetingWords(day, true)
  const say = (next: Phrases): void => store.change({ settings: changeWords(store.doc.settings, 'greeting', next) })
  const ids: Phrase[] = version === 'both' ? ['greetingAr', 'greetingEn'] : version === 'ar' ? ['greetingAr', 'wishAr'] : ['greetingEn', 'wishEn']
  const lines = ids.filter(id => layers.some(layer => layer.id === id && layer.when?.split(' ').includes(version)))
  const isSecond = lines.every(id => own[id] === second[id])
  return h('div', { class: 'group' },
    ...lines.map((id, i) => field(`words-${id}`, i ? t.secondLine : t.words, languageIn(id), own[id] ?? usual[id] ?? '', {
      // An empty line brings the usual words back, but not while somebody has only just taken out the old ones
      ontext: (text: string) => { if (text.trim()) say({ [id]: text === usual[id] ? '' : text }) },
      onblur: (event: FocusEvent) => {
        if ((event.currentTarget as HTMLInputElement).value.trim()) return
        say({ [id]: '' })
        redraw()
      },
    })),
    link('other-words', t.otherWords, () =>
      say(isSecond ? { greetingAr: '', greetingEn: '', wishAr: '', wishEn: '' } : second)))
}
