// All details of one person as a form: to change them, or for somebody new. Nothing changes in the list before it is saved.
import { FIELD_NAMES, LONGEST_DETAIL, nameOf, nextNumber, webFrom, type Field, type Person, type Version } from '../../lib/index.ts'
import type { Store } from '../contract.ts'
import { choice, h, words } from '../dom.ts'
import { face } from './face.ts'
import { dirOf } from './row.ts'

export type FormActs = {
  /** another: an empty form follows. */
  save(person: Person, another?: boolean): void
  cancel(): void
  remove(): void
  choosePhoto(): void
}

/** Somebody new gets the next number and the usual ending of the addresses. words: what somebody has looked for and not found. */
export function newPerson(people: Person[], words = ''): Omit<Person, 'id'> {
  const number = nextNumber(people), web = webFrom(people), name = words.trim()
  const field = /[\u0600-\u06ff]/.test(name) ? 'nameAr' : /\p{L}/u.test(name) ? 'nameEn' : undefined
  return { ...(field && { [field]: name }), ...(number && { number }), ...(web && { email: `@${web}` }) }
}

/** The person without what stays empty. The ending of an address alone is none. */
export function tidyForm(draft: Omit<Person, 'id'>, id: string): Person {
  const { version, smaller, right, short, sample: _, ...texts } = draft
  const said = Object.entries(texts).map(([field, value]) => [field, value.trim()] as const)
    .filter(([field, value]) => value && !(field === 'email' && value.startsWith('@')))
  return {
    id, ...Object.fromEntries(said),
    ...(version && { version }), ...(smaller && { smaller }), ...(right && { right }), ...(short && { short }),
  }
}
export const hasName = ({ nameAr, nameEn }: Omit<Person, 'id'>): boolean => Boolean(nameAr?.trim() || nameEn?.trim())

/** draft: takes everything that is typed, so nothing is lost when the form is drawn again. id: of somebody who is in the list. */
export function personForm(draft: Omit<Person, 'id'>, store: Store, act: FormActs, id?: string): HTMLElement {
  const t = words(), { doc: { people, settings }, view: { lang }, pictures } = store
  const known = people.find(person => person.id === id)
  const pair = (ar: Field, en: Field): Field[] => (lang === 'ar' ? [ar, en] : [en, ar])
  const missing = h('small', { class: 'wrong', id: 'f-name-first', hidden: true }, t.person.nameFirst)

  function field(name: Field): HTMLInputElement {
    const mode = { mobile: 'tel', phone: 'tel', ext: 'numeric', email: 'email' }[name as string]
    const input = h('input', {
      class: 'input', maxlength: LONGEST_DETAIL, dir: dirOf(name), value: draft[name] ?? '', 'data-key': `form-${name}`,
      autocomplete: 'off', spellcheck: 'false',
      inputmode: mode, lang: /Ar$/.test(name) ? 'ar' : undefined,
      oninput: () => {
        draft[name] = input.value
        if (name.startsWith('name')) complain(false)
      },
      // The ending of the address stands there already, and only the beginning is typed.
      onfocus: () => { if (name === 'email' && input.value.startsWith('@')) input.setSelectionRange(0, 0) },
    })
    return input
  }
  const names = pair('nameAr', 'nameEn').map(name => [name, field(name)] as const)
  function complain(on: boolean): void {
    missing.hidden = !on
    for (const [, input] of names) {
      input.setAttribute('aria-invalid', String(on))
      if (on) input.setAttribute('aria-describedby', missing.id)
    }
    if (on) names[0]![1].focus()
  }
  const label = (name: Field, input = field(name)): HTMLElement =>
    h('label', { class: 'field' }, name === 'email' ? t.person.email : FIELD_NAMES[name][lang], input,
      name === 'number' && !known && draft.number !== undefined && h('small', {}, t.person.nextFree))

  const photo = FIELD_NAMES.photo[lang]
  const picture = h('div', { class: 'field', role: 'group', 'aria-label': photo }, photo, h('div', { class: 'f-picture' },
    face({ id: '', ...draft }, pictures),
    h('button', { class: 'button lean', type: 'button', 'data-key': 'form-photo', onclick: act.choosePhoto },
      draft.photo ? t.person.replacePhoto : t.person.choosePhoto),
    draft.photo && h('button', {
      class: 'link', type: 'button', 'data-key': 'form-no-photo',
      onclick: event => {
        delete draft.photo
        const button = event.currentTarget as HTMLElement, group = button.parentElement!
        group.querySelector('.f-face')!.replaceWith(face({ id: '', ...draft }, pictures))
        const choose = group.querySelector<HTMLElement>('.button')!
        choose.textContent = t.person.choosePhoto
        choose.focus()
        button.remove()
      },
    }, t.person.removePhoto)))

  const languages = t.slips.signature, usual = settings.card.version ?? 'both'
  const save = (another = false): void => (hasName(draft) ? act.save(tidyForm(draft, id ?? ''), another) : complain(true))
  const title = known ? t.person.of(nameOf(known, lang)) : t.add
  return h('div', { class: 'f-box f-form', role: 'row' }, h('form', {
    role: 'gridcell', novalidate: true, 'aria-label': title,
    onsubmit: event => { event.preventDefault(); save() },
  },
  h('h3', {}, title),
  h('div', { class: 'f-two' },
    ...names.map(([name, input]) => label(name, input)), missing,
    ...pair('titleAr', 'titleEn').map(name => label(name)),
    label('mobile'), label('email'), label('number'), picture,
    ...pair('deptAr', 'deptEn').map(name => label(name)), label('phone'), label('ext')),
  h('fieldset', { class: 'f-only' }, h('legend', {}, t.person.only),
    choice<Version>('f-version', languages.languages, [['both', languages.both], ['ar', languages.ar], ['en', languages.en]],
      draft.version ?? usual, version => { draft.version = version }),
    h('div', { class: 'ticks' }, h('label', {}, h('input', {
      type: 'checkbox', checked: Boolean(draft.smaller), 'data-key': 'form-smaller',
      onchange: event => { draft.smaller = (event.target as HTMLInputElement).checked },
    }), t.person.smaller))),
  h('div', { class: 'actions' },
    h('button', { class: 'button main', 'data-key': 'form-save' }, t.save),
    !known && h('button', { class: 'button', type: 'button', 'data-key': 'form-another', onclick: () => save(true) }, t.person.another),
    h('button', { class: 'link', type: 'button', 'data-key': 'form-cancel', onclick: act.cancel }, t.person.cancel),
    known && h('button', { class: 'link f-far', type: 'button', 'data-key': 'form-remove', onclick: act.remove }, t.person.remove))))
}
