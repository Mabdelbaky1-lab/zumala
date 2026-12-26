// "The files are ready": what to do with each of them now, with the message for the whole office.
import {
  copy, FILE_NAMES, messageForAll, nextOccasion, occasionsFrom, packageName, today, type Entry,
} from '../../lib/index.ts'
import { both, h, icon, ltr, note, words, type Inside } from '../dom.ts'
import { OPEN } from '../open.ts'
import type { Bench } from './bench.ts'
import type { Done } from './making.ts'
import { button, closeButton, link } from './slip.ts'

/** close: leaves the sheet. again: back to the choice. */
export function readySheet(
  { store, others }: Bench, { file, contents, doc, job, news }: Done, close: () => void, again: () => void,
): Inside[] {
  const { lang } = store.view, t = words().sheets, r = t.ready, names = FILE_NAMES[job.language], coming = store.coming()
  const step = (entry: Entry, who: string, name: string, say: (file: string) => string[]): Inside => {
    const [what, how] = say(name) as [string, string]
    return contents[entry] && h('section', {}, h('h3', {}, who), h('b', {}, ...withName(what, name)), h('p', {}, ...withName(how, name)))
  }
  const order = occasionsFrom(today(), doc.settings.greeting.dates), at = order.findIndex(({ day }) => day === coming.day)
  const next = order[contents.greetings || contents.page || contents.folders ? (at + 1) % order.length : at]!
  const day = file.lastIndexOf(' ') + 1 // the date reads from the left to the right, also behind an Arabic name
  return [
    h('header', {},
      h('div', {}, h('h2', {}, r.h), h('p', {}, r.look, ' ', h('b', {}, h('bdi', {}, file.slice(0, day), ltr(file.slice(day)))))),
      h('button', { class: 'button', 'data-key': 'again', onclick: again }, r.again),
      closeButton(close)),
    h('div', { class: 'd-steps' },
      contents.page && h('div', {},
        h('section', {}, h('h3', {}, t.handout.page.h), pageSteps()),
        !contents.folders && h('section', {}, h('b', {}, r.noPlace),
          h('p', {}, r.noPlaceHow, ' ', link('to-signature', r.noPlaceGo, () => store.show({ tab: 'signature' }))))),
      h('div', {},
        step('cards', t.handout.cards.h, `${names.cards}.pdf`, r.cards),
        step('greetings', t.handout.greetings.h, names.forChat, r.greetings),
        step('folders', t.handout.folders.h, names.forOne, r.folders),
        OPEN.certificate && step('certificates', t.handout.certificates.h, `${names.certificates}.pdf`, r.certificates),
        step('project', t.handout.project.h, `${packageName(doc.office, job.language, '')}.zumala`, r.project),
        h('section', {}, h('h3', {}, nextOccasion(next)[lang]), h('p', {}, r.nextHow),
          OPEN.calendar && button('calendar', 'day', words().slips.greeting.calendar, () => others.more().calendar())))),
  ]

  function pageSteps(): HTMLElement {
    const name = `${names.page}.html`, [what, how] = r.page(name) as [string, string]
    // A signature that most have already is not named, else thirty people paste the same one again
    const isNew = !news || news.signature.length === doc.people.length
    const text = messageForAll(contents.greetings && coming.day, isNew)[lang]
    const send = (): void => {
      const html = text.split('\n').map(line => h('div', { dir: 'auto' }, line).outerHTML).join('')
      note(both(t => (copy({ html, text }) ? `${t.copiedShort}.` : t.notes.noCopy)))
    }
    return h('ol', {},
      h('li', {}, h('b', {}, ...withName(what, name)), h('p', {}, ...withName(how, name))),
      h('li', {}, h('b', {}, r.message), h('p', { class: 'd-message', dir: 'auto' }, text),
        h('button', { class: 'button main lean', 'data-key': 'copy-all', onclick: send }, icon('copy'), r.copy)))
  }
}

/** The name of a file looks as in the folder, also when it is in the other language than the sentence around it. */
function withName(text: string, name: string): Inside[] {
  const [before, after] = text.split(name)
  return after === undefined ? [text] : [before, h('bdi', {}, name), after]
}
