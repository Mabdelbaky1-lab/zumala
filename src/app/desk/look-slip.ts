// "Logo and colour": what is set once for everything that is made.
import {
  checkLogo, contrast, ListError, LOOKS, palette, sentence, TROUBLE, webFrom, whiteOn,
  type Office, type OfficeField, type Page, type Person,
} from '../../lib/index.ts'
import type { Store } from '../contract.ts'
import { h, icon, note, paint, words, type Inside } from '../dom.ts'
import type { Bench } from './bench.ts'
import { changeSettings, field, hint, inOrder, remarks, tick, ticks, tiles, title, toggle, wouldBe } from './slip.ts'

const COLOURS = ['#1c50a8', '#1d6b57', '#8a3b2b', '#e3a51d'] // blue, green, brick, gold
const SECOND = 'd-second', DETAILS = 'd-details'

export function lookSlip(bench: Bench, person: Person): Inside[] {
  const { store, unfolded } = bench, { people, office, settings, sample } = store.doc, { lang } = store.view, t = words().slips.look
  const isNew = !sample && !office.officeAr?.trim() && !office.officeEn?.trim()
  const looks = LOOKS.card.map(({ id, name }) => {
    const { w, h: high } = LOOKS.card.find(look => look.id === id)!.pages[0]!, from = { ...settings, card: { ...settings.card, look: id } }
    return [id, name[lang], wouldBe(bench, `look-${id}`, person, from, { kind: 'card', part: 'front' }, w < high ? 53 : 90)] as const
  })
  const look = settings.card.look as keyof typeof t.notes
  return [
    title(t.h, isNew ? t.setup(people.length) : t.sub),
    logo(bench),
    h('fieldset', { class: 'group' }, h('legend', {}, t.colour),
      samples(bench, 'colour', settings.colour, colour => changeSettings(store, { colour })),
      ofLogo(store).length === 2 && hint(t.fromLogo),
      hint(whiteOn(contrast('#ffffff', settings.colour))[lang]),
      second(bench)),
    tiles('d-look', t.style, 'three', looks, settings.card.look, look =>
      changeSettings(store, { signature: { ...store.doc.settings.signature, look }, card: { ...store.doc.settings.card, look } }),
    hint(t.notes[look] ?? '')),
    h('div', { class: 'group' },
      h('h3', {}, t.company),
      ...inOrder(lang, officeField(bench, 'officeAr', t.nameAr, 'ar'), officeField(bench, 'officeEn', t.nameEn, 'en')),
      h('details', { open: unfolded.has(DETAILS) },
        // Noted with the press and not when it has opened: a drawing may come in between
        h('summary', { 'data-key': 'details', onclick: () => { if (!unfolded.delete(DETAILS)) unfolded.add(DETAILS) } },
          icon('next'), t.details),
        h('div', { class: 'd-stack' },
          officeField(bench, 'web', t.web, 'en', office.web && office.web === webFrom(people) && h('small', {}, t.webNote)),
          officeField(bench, 'officePhone', t.phone, 'en'),
          ...inOrder(lang, officeField(bench, 'addressAr', t.addrAr, 'ar'), officeField(bench, 'addressEn', t.addrEn, 'en'))))),
  ]
}

/** What is typed goes in as it is. It is tidied where it is printed. */
function officeField({ store }: Bench, name: OfficeField, label: string, lang: 'ar' | 'en', below?: Inside): HTMLElement {
  return field(name, label, lang, store.doc.office[name] ?? '', {
    inputmode: name === 'officePhone' ? 'tel' : undefined,
    ontext: (text: string) => {
      const { [name]: _, ...rest } = store.doc.office
      store.change({ office: { ...rest, ...(text && { [name]: text }) } as Office })
    },
  }, below)
}

// ---- the logo

function logo(bench: Bench): HTMLElement {
  const { store } = bench, { office, settings } = store.doc, { lang } = store.view, t = words().slips.look
  const known = store.pictures.get(office.logo ?? ''), take = (files?: FileList | null): void => void takeLogo(bench, files?.[0])
  const input = h('input', {
    type: 'file', accept: '.svg,image/*', class: 'spoken', 'data-key': 'logo', 'aria-label': known ? t.logoNew : t.choose,
    onchange: event => take((event.currentTarget as HTMLInputElement).files),
  })
  const over = (is: boolean) => (event: DragEvent): void => {
    event.preventDefault()
    ;(event.currentTarget as HTMLElement).classList.toggle('over', is)
  }
  // Whatever is dropped here is a logo, and not a list
  const drop = (event: DragEvent): void => { over(false)(event); take(event.dataTransfer?.files) }
  const onto = { ondragover: over(true), ondragleave: over(false), ondrop: drop }
  if (!known) {
    return h('div', { class: 'group' }, h('h3', {}, t.logo),
      h('label', { class: 'drop', ...onto }, input, icon('photo'), h('b', {}, t.choose), h('small', {}, t.logoHint)))
  }
  const { w, h: high, logo } = known, scale = Math.min(64 / w, 40 / high), box = { x: 0, y: 0, w: w * scale, h: high * scale }
  const page: Page = {
    kind: 'poster', unit: 'px', w: box.w, h: box.h, bleed: 0, items: [{
      kind: 'image', id: 'logo', src: office.logo!, box, full: { w, h: high }, crop: { x: 0, y: 0, w, h: high }, radius: 0, alt: '',
      ...(known.pale && { ink: palette(settings.colour).brand }),
    }],
  }
  return h('div', { class: 'group' }, h('h3', {}, t.logo),
    h('label', { class: 'd-logo', ...onto }, input,
      h('span', { 'aria-hidden': true }, paint(page, store.pictures, box.w, '')),
      h('span', {}, h('b', { class: 'link' }, t.logoNew), h('small', { class: 'hint' }, t.logoHint))),
    logo?.ground === 'box' && hint(t.clean),
    ...checkLogo(known).map(problem => h('p', { class: 'd-remark' }, sentence(problem).reason[lang])),
    ...remarks(store, ['logo.small'], 'logo').slice(0, 1),
    ticks(
      tick('plate', t.white, settings.plate ?? false, plate => changeSettings(store, { plate })),
      tick('name-in-logo', t.has, settings.nameInLogo ?? false, nameInLogo => changeSettings(store, { nameInLogo }))))
}

/** The logo as it is, with the colours that are in it. */
async function takeLogo({ store }: Bench, file: File | undefined): Promise<void> {
  if (!file) return
  try {
    const name = await store.putPicture(file, 'logo'), [colour, second] = store.pictures.get(name)?.logo?.colours ?? []
    store.change({
      office: { ...store.doc.office, logo: name },
      ...(colour && { settings: { ...store.doc.settings, colour, second } }),
    })
  } catch (error) {
    if (!(error instanceof ListError)) throw error
    const { label, reason } = TROUBLE[error.trouble](file.name)
    note({ ar: `${label.ar} ${reason.ar}`, en: `${label.en} ${reason.en}` })
  }
}

// ---- the colours

/** The colours of the logo that are not among ours. */
const ofLogo = ({ pictures, doc: { office } }: Store): string[] =>
  (pictures.get(office.logo ?? '')?.logo?.colours ?? []).slice(0, 2).filter(colour => !COLOURS.includes(colour))

/** Samples to choose from: first those of the logo, then four of ours, then any other one. */
function samples({ store }: Bench, name: string, chosen: string | undefined, act: (colour: string) => void): HTMLElement {
  const t = words().slips.look, all = [...ofLogo(store), ...COLOURS]
  const isOther = chosen !== undefined && !all.includes(chosen)
  const sample = (colour: string, i: number): HTMLElement => {
    const known = COLOURS.indexOf(colour)
    return h('label', {},
      h('input', {
        type: 'radio', name: `d-${name}`, value: colour, checked: colour === chosen, 'data-key': `${name}-${colour}`,
        'aria-label': known < 0 ? t.logoColour(i + 1) : t.colours[known], onchange: () => act(colour),
      }),
      h('i', { style: `background: ${colour}` }))
  }
  return h('div', { class: 'colours' },
    ...all.map(sample),
    h('label', { class: `any${isOther ? ' d-on' : ''}`, style: isOther && `background: ${chosen}` },
      h('input', {
        type: 'color', value: chosen ?? COLOURS[0], 'data-key': `${name}-any`, 'aria-label': t.own,
        oninput: event => act((event.currentTarget as HTMLInputElement).value),
      }),
      !isOther && icon('plus')))
}

/** Without a second colour the pieces take one that follows from the first. */
function second(bench: Bench): HTMLElement {
  const { store, unfolded } = bench, { settings } = store.doc, t = words().slips.look, isOpen = unfolded.has(SECOND) || !!settings.second
  if (!isOpen) return toggle(bench, SECOND, t.second)
  const close = h('button', {
    class: 'link d-link', 'data-key': SECOND, 'aria-expanded': true,
    onclick: () => { unfolded.delete(SECOND); if (settings.second) changeSettings(store, { second: undefined }); else bench.redraw() },
  }, t.second)
  return h('div', { class: 'group' }, close, samples(bench, 'second', settings.second, second => changeSettings(store, { second })))
}
