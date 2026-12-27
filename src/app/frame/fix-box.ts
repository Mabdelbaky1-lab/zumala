// The box below a row: what is wrong with this person, and everything that can be done about it, without leaving the list.
import { accept, copy, firstNameOf, LONGEST_DETAIL, readPhone, withoutSecond, type Person, type Problem } from '../../lib/index.ts'
import type { Store } from '../contract.ts'
import { both, h, note, say, words, type Inside } from '../dom.ts'
import { boxOf, withFix, type Typed } from './box.ts'
import { face } from './face.ts'

export type FixActs = {
  /** The list with what was done about it. The next mistake follows. */
  save(people: Person[]): void
  choosePhoto(): void
}
/** What stands in a field that somebody has changed: "p12 mobile" → "0522000967". It outlives a new drawing. */
export type Draft = Map<string, string>
const keyOf = ({ person, field, short }: Typed): string => `${person} ${field}${short ? ' short' : ''}`

/**
 * The list with everything that is typed into the box so far, or nothing when that changes nothing.
 * saved: somebody has pressed "Save", so the short name that we have proposed counts too.
 */
export function typedIn(problem: Problem, draft: Draft, { doc: { people }, view: { lang } }: Store, saved = false): Person[] | undefined {
  const typed = boxOf(problem, people, lang, false).fields
    .filter(field => draft.has(keyOf(field)) || (field.short && (saved || draft.size)))
  const next = withFix(people, typed.map(field => ({ ...field, value: draft.get(keyOf(field)) ?? field.value })))
  return next.some((person, i) => person !== people[i]) ? next : undefined
}

export function fixBox(problem: Problem, draft: Draft, last: boolean, store: Store, act: FixActs): HTMLElement {
  const t = words(), { doc, view: { lang }, pictures } = store, { people, office, sample } = doc
  const box = boxOf(problem, people, lang, last), person = people.find(({ id }) => id === problem.person)!
  const isPhoto = problem.code.startsWith('photo.'), isTwice = problem.code === 'person.twice'

  /** "8 of 9 digits", as long as it is a phone number of a country that we know. */
  const count = (typed: string): string => {
    const digits = readPhone(typed, office.home, sample).digits
    return digits ? t.box.count(...digits) : ''
  }
  function field(one: Typed, i: number): HTMLElement {
    const { field, label, value, dir } = one, key = keyOf(one), id = `f-fix-${i}`
    const isPhone = field === 'mobile' || field === 'phone', now = draft.get(key) ?? value
    const digits = isPhone && h('small', { id: `${id}-count` }, count(now))
    const input = h('input', {
      id, class: 'input big', maxlength: LONGEST_DETAIL, dir, value: now, 'data-key': id, autocomplete: 'off', spellcheck: 'false',
      lang: /Ar$/.test(field) ? 'ar' : undefined,
      inputmode: isPhone ? 'tel' : field === 'email' ? 'email' : undefined,
      'aria-invalid': problem.sure && !one.short && field === problem.field,
      'aria-describedby': digits ? `f-why ${id}-count` : 'f-why',
      oninput: ({ target }) => {
        const input = target as HTMLInputElement
        draft.set(key, input.value)
        input.setAttribute('aria-invalid', 'false') // while somebody types nothing is wrong yet
        if (!digits || digits.textContent === count(input.value)) return
        digits.textContent = count(input.value)
        say(digits.textContent)
      },
      onchange: ({ target }) => {
        const input = target as HTMLInputElement, { state } = readPhone(input.value, office.home, sample)
        if (isPhone) input.setAttribute('aria-invalid', String(state !== 'fine' && state !== 'unsure'))
      },
    })
    return h('label', { class: 'field' }, label, input, digits)
  }

  const { take, ask } = box, link = (key: string, label: string, onclick: () => void): HTMLElement =>
    h('button', { class: 'link', type: 'button', 'data-key': `fix-${key}`, onclick }, label)
  const fields = box.fields.map(field)
  const beside: Inside = take && h('button', {
    class: 'button', type: 'button', 'data-key': 'fix-take',
    onclick: () => act.save(withFix(people, [{ person: person.id, field: box.fields[0]!.field, value: take.value }])),
  }, take.label)
  return h('div', { class: 'f-box', role: 'row' }, h('form', {
    role: 'gridcell', novalidate: true, 'aria-labelledby': 'f-what',
    onsubmit: event => {
      event.preventDefault()
      if (isPhoto) act.choosePhoto()
      else act.save(isTwice ? withoutSecond(people, problem) : typedIn(problem, draft, store, true) ?? people)
    },
  },
  h('h3', { id: 'f-what' }, box.title),
  h('p', { id: 'f-why' }, box.help),
  problem.code === 'photo.small' && h('div', { class: 'f-small-photo' }, face(person, pictures)),
  (fields.length > 0 || beside) && h('div', { class: `f-fields${box.fields[0]?.short ? ' f-long' : ''}` }, ...fields, beside),
  h('div', { class: 'actions' },
    h('button', { class: 'button main', 'data-key': 'fix-save' }, box.main),
    box.keep && link('keep', box.keep, () => act.save(accept(people, problem))),
    ask && link('ask', ask.label, () => {
      const text = h('p', { lang, dir: t.dir }, ask.text), done = copy({ html: text.outerHTML, text: ask.text })
      note(both(t => (done ? t.notes.questionCopied(firstNameOf(person, t.dir === 'rtl' ? 'ar' : 'en')) : t.notes.noCopy)))
    }))))
}
