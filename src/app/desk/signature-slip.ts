// The settings of the signature: its languages, what it shows, and how long its code is.
import { firstNameOf, languageOf, type Person, type Version } from '../../lib/index.ts'
import { h, words, type Inside } from '../dom.ts'
import { OPEN } from '../open.ts'
import type { Bench } from './bench.ts'
import { button, group, hint, languages, partTicks, remarks, tick, ticks, title, versions } from './slip.ts'

const ITEMS = ['title', 'office', 'mobile', 'email', 'officePhone', 'web', 'address']
const GMAIL = 10_000 // characters. A longer signature is cut there.

/** picture: the place of the group "Picture", which belongs to another part of the page. */
export function signatureSlip(bench: Bench, person: Person, picture: HTMLElement): Inside[] {
  const { store, others, letters } = bench, t = words().slips.signature, { people, settings } = store.doc
  const first = firstNameOf(person, store.view.lang), length = letters.signature(person)?.html.length
  const only = (version: Version | undefined): void => store.change({
    people: store.doc.people.map(one => {
      const { version: _, ...rest } = one
      return one.id !== person.id ? one : version ? { ...rest, version } : rest
    }),
  })
  const design = store.designs().find(({ kind }) => kind === 'signature')!
  if (OPEN.signaturePicture) others.more().signaturePicture(picture)
  return [
    title(t.h),
    h('div', { class: 'group' },
      languages(store, 'signature', t.languages),
      ticks(tick('different', t.differentFor(first), person.version !== undefined,
        on => only(on ? settings.signature.version ?? languageOf(people) : undefined))),
      person.version && versions('person', t.differentFor(first), person.version, only),
      person.version && hint(t.alsoAll)),
    group(t.shown, h('div', { class: 'ticks d-pairs' }, ...partTicks(store, design, ITEMS.map((detail, i) => [[detail], t.items[i]!])))),
    OPEN.signaturePicture && picture,
    h('hr'),
    h('div', { class: 'group' },
      length !== undefined && meter(length / GMAIL),
      length !== undefined && hint(t.length(length)),
      ...remarks(store, ['signature.long', 'parts.overlap'], 'signature').slice(0, 1),
      hint(t.rules)),
    h('hr'),
    h('div', { class: 'group' },
      button('copy-message', 'copy', words().copyMessage(first), () => letters.copyMessage(person)), hint(words().eachMessage)),
  ]
}

export const meter = (share: number): HTMLElement =>
  h('span', { class: 'meter', 'aria-hidden': true }, h('i', { style: `inline-size: ${Math.min(share, 1) * 100}%` }))
