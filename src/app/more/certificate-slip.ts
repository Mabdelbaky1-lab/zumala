// The slip of the certificates: what for, with which facts, signed by whom, and how they look. Who gets one is ticked in the list.
import {
  changeOf, changeParts, designsOf, detailsFor, forPerson, languageOf, layout, loadFonts, LONGEST_WORDS, LOOKS, nameOf, partsIn, signerOf, ticked,
  today, written, type Lang, type Person, type Settings,
} from '../../lib/index.ts'
import type { Store } from '../contract.ts'
import { choice, fill, h, paint, words } from '../dom.ts'
import { askedFor, hoursIn, withFact, type Fact } from './facts.ts'

const optionsOf = <Key extends string>(texts: Record<Key, string>): [Key, string][] => Object.entries(texts) as [Key, string][]

export function certificateSlip(place: HTMLElement, store: Store): void {
  const { doc: { people, settings }, view } = store, { certificate } = settings, t = words(), c = t.slips.certificate, s = t.slips.signature
  const usual = languageOf(people)
  fill(place, h('div', { class: 'm-slip' },
    h('h2', {}, c.h),
    h('p', { class: 'm-lede' }, view.together ? c.togetherTip : `${c.tick} ${c.tip}`),
    h('button', { class: 'button m-narrow', 'data-key': 'certificate-list', onclick: () => store.show({ place: 'list' }) },
      c.chosen(ticked(people, settings).length)),
    choice('certificate-kind', c.kind, optionsOf(c.kinds), certificate.kind, kind => set(store, { kind })),
    h('div', { class: 'group' }, ...factsAndDate(store), signer(store)),
    style(store),
    choice('certificate-languages', s.languages, [['both', s.both], ['ar', s.ar], ['en', s.en]], certificate.version ?? usual,
      version => set(store, { version: version === usual ? undefined : version })), // the languages of the list are no choice of anybody
    hiddenParts(store)))
}

const set = (store: Store, next: Partial<Settings['certificate']>): void => {
  const { settings } = store.doc
  store.change({ settings: { ...settings, certificate: { ...settings.certificate, ...next } } })
}

// ---- What stands on it

/** Each fact in both languages, that of the page first. The hours are a number, so one field is enough, and the date stands beside it. */
function factsAndDate(store: Store): (HTMLElement | false)[] {
  const { doc: { settings: { certificate: { kind } } }, view: { lang } } = store, c = words().slips.certificate
  const sides: Lang[] = lang === 'ar' ? ['ar', 'en'] : ['en', 'ar'], asked = askedFor(kind)
  const inWords = asked.flatMap(({ fact, needed }) => (fact === 'hours' ? [] : [
    ...sides.map(side => factField(store, fact, side)),
    !needed && h('p', { class: 'hint', id: `m-${fact}-hint` }, c.empty),
  ]))
  return asked.some(({ fact }) => fact === 'hours')
    ? [
      ...inWords,
      h('div', { class: 'm-hours' }, hoursField(store), dateField(store)),
      h('p', { class: 'hint', id: 'm-hours-hint' }, `${c.hours}: ${c.empty}`),
    ]
    : [...inWords, dateField(store)]
}

const LABELS = {
  reason: { ar: 'reasonAr', en: 'reasonEn' }, course: { ar: 'courseAr', en: 'courseEn' }, place: { ar: 'placeAr', en: 'placeEn' },
} as const

function factField(store: Store, fact: Exclude<Fact, 'hours'>, side: Lang): HTMLElement {
  const c = words().slips.certificate, given = { lang: side, dir: side === 'ar' ? 'rtl' : 'ltr' }, isReason = fact === 'reason'
  return h('label', { class: 'field' },
    c[LABELS[fact][side]],
    isReason && h('small', given, c.reasonStart[side]),
    h('input', {
      ...given, class: 'input', maxlength: LONGEST_WORDS, 'data-key': `certificate-${fact}-${side}`,
      'aria-describedby': fact !== 'course' && `m-${fact}-hint`,
      placeholder: isReason && c.reasonLike[side], value: store.doc.settings.certificate.facts[side][fact] ?? '',
      ontext: text => store.change({ settings: withFact(store.doc.settings, fact, text, side) }),
    }))
}

function hoursField(store: Store): HTMLElement {
  const { facts } = store.doc.settings.certificate
  return h('label', { class: 'field' }, words().slips.certificate.hours, h('input', {
    class: 'input', inputmode: 'decimal', maxlength: 5, 'data-key': 'certificate-hours', 'aria-describedby': 'm-hours-hint',
    value: facts.ar.hours ?? facts.en.hours ?? '',
    oninput: ({ target }) => { // what is no number is gone at once, so nobody finds it on the certificate
      const field = target as HTMLInputElement, number = hoursIn(field.value)
      if (field.value !== number) field.value = number
    },
    ontext: text => store.change({ settings: withFact(store.doc.settings, 'hours', hoursIn(text)) }),
  }))
}

/**
 * The browser writes a date in its own language and with its own digits. So the date as it is printed lies over the field, until
 * somebody is in it.
 */
function dateField(store: Store): HTMLElement {
  const dateNow = (): string => store.doc.settings.certificate.date ?? today()
  return h('label', { class: 'field' }, words().slips.certificate.date, h('span', { class: 'm-date' },
    h('input', {
      class: 'input', type: 'date', min: '2000-01-01', max: '2099-12-31', value: dateNow(), 'data-key': 'certificate-date',
      onchange: ({ target }) => { // while somebody types a year, it is the year 2 and the year 20 for a moment
        const { validity, value } = target as HTMLInputElement
        if (validity.valid) set(store, { date: value || undefined })
      },
      onblur: ({ target }) => { (target as HTMLInputElement).value = dateNow() }, // nothing half typed stays behind
    }),
    h('span', { 'aria-hidden': 'true' }, written(dateNow(), store.view.lang))))
}

function signer(store: Store): HTMLElement {
  const { doc: { people, settings }, view: { lang } } = store, c = words().slips.certificate
  const title = ({ titleAr, titleEn }: Person): string | undefined => (lang === 'ar' ? titleAr || titleEn : titleEn || titleAr)
  const nameAndTitle = (person: Person): string => [nameOf(person, lang), title(person)].filter(Boolean).join(lang === 'ar' ? '، ' : ', ')
  return h('label', { class: 'field' }, c.signer, h('select', {
    class: 'input', 'data-key': 'certificate-signer', value: signerOf(people, settings)?.id ?? '',
    onchange: ({ target }) => set(store, { signer: (target as HTMLSelectElement).value }),
  }, h('option', { value: '' }, c.nobody), ...people.map(person => h('option', { value: person.id }, nameAndTitle(person)))))
}

// ---- How it looks

function style(store: Store): HTMLElement {
  const { look: chosen, letters } = store.doc.settings.certificate, t = words()
  return h('fieldset', { class: 'group' },
    h('legend', {}, t.slips.look.style),
    h('div', { class: 'tiles two m-styles' }, ...LOOKS.certificate.map(({ id }) => h('label', {},
      h('input', {
        type: 'radio', name: 'certificate-style', value: id, checked: id === chosen, 'data-key': `certificate-style-${id}`,
        onchange: () => set(store, { look: id }),
      }),
      h('span', { class: 'pic', 'aria-hidden': 'true' }, inStyle(store, id)),
      h('span', { class: 'word' }, t.slips.look.styles[id as 'weave' | 'axis'])))),
    h('p', { class: 'hint' }, t.slips.look.notes.weave), // both have the band, and both tiles stand beside this sentence
    h('div', { class: 'ticks' }, h('label', {}, h('input', {
      type: 'checkbox', checked: letters === 'hand', 'data-key': 'certificate-hand',
      onchange: async ({ target }) => {
        const box = target as HTMLInputElement
        if (box.checked) await loadFonts('hand').catch(() => {})
        set(store, { letters: box.checked ? 'hand' : undefined }) // as it is now: it may have been pressed again in the meantime
      },
    }), t.slips.greeting.hand)))
}

/** The certificate of the chosen person as it would be in this style, small. */
function inStyle(store: Store, look: string): HTMLElement | false {
  const { doc: { settings, office, people }, view, pictures } = store, person = people.find(({ id }) => id === view.person)
  if (!person) return false
  const designs = designsOf({ ...settings, certificate: { ...settings.certificate, look } }, office, people)
  const design = designs.find(({ kind }) => kind === 'certificate')!
  return paint(layout(forPerson(design, person), detailsFor(person, design, office), store.job().kit), pictures, 138, '')
}

/** What somebody has hidden by hand on the certificate itself comes back here, because there it can no longer be pressed. */
function hiddenParts(store: Store): HTMLElement | false {
  const design = store.designs().find(({ kind }) => kind === 'certificate')!
  const changeNow = (id: string) => changeOf(store.doc.settings, design, id)
  const hidden = partsIn(design).filter(({ ids }) => ids.some(id => changeNow(id)?.hidden))
  const show = (settings: Settings, id: string): Settings => {
    const { hidden: _, ...rest } = changeNow(id) ?? {}
    return changeParts(settings, design, id, rest)
  }
  return hidden.length > 0 && h('button', {
    class: 'link', 'data-key': 'certificate-hidden',
    onclick: () => store.change({ settings: hidden.flatMap(({ ids }) => ids).reduce(show, store.doc.settings) }),
  }, words().slips.part.hidden(hidden.length))
}
