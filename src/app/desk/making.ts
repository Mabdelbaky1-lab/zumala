// The files are being made: one download at a time, with its progress and a way to stop it. Whoever closes the sheet can go on working,
// and the button at the head of the desk says how far the files are.
import {
  givenNow, making, packageName, packageZip, piecesIn, save,
  type Contents, type Entry, type Job, type Step,
} from '../../lib/index.ts'
import type { Doc, Store } from '../contract.ts'
import { both, h, note, say, words, type Inside } from '../dom.ts'
import { askBeforeLeaving } from '../way-back.ts'
import type { Fresh } from './contents.ts'
import { meter } from './signature-slip.ts'

/** What went out, for the sheet that says what to do now. news: who needed what before it, or nothing at the first time. */
export type Done = { file: string; contents: Contents; doc: Doc; job: Job; news: Fresh | undefined }
export type Work = {
  /** Which entry is being made, and how much of it and of the whole is done. */
  now(): { entry?: Entry; made: ReadonlySet<Entry>; step?: Step; contents: Contents } | undefined
  done(): Done | undefined
  /** make: what goes in. It is asked for after the press, because the staff page has to be loaded first. */
  start(make: (job: Job) => Promise<Contents>, news: Fresh | undefined): Promise<void>
  stop(): void
  /** "Download for all", or how far the files are. */
  label(): string
}

const SLOW = 800    // ms. Whatever is ready sooner needs no sheet of its own.
const OFTEN = 100   // ms between two drawings

/** redraw: shows how far the files are. */
export function worker(store: Store, redraw: () => void): Work {
  let now: ReturnType<Work['now']>, done: Done | undefined, stopper: AbortController | undefined
  const isOpen = (): boolean => store.view.sheet === 'handout' || store.view.sheet === 'making'
  const percent = (): number => Math.floor((now?.step?.share ?? 0) * 100)

  async function start(make: (job: Job) => Promise<Contents>, news: Fresh | undefined): Promise<void> {
    if (stopper) return
    const { signal } = stopper = new AbortController(), { doc } = store
    askBeforeLeaving('making', true)
    let drawn = 0, quarter = 0
    const progress = (step: Step): void => {
      now = now && { ...now, step }
      if (Math.floor(step.share * 4) > quarter) {
        quarter = Math.floor(step.share * 4)
        if (quarter < 4) say(words().sheets.making.top(quarter * 25))
      }
      if (Date.now() - drawn < OFTEN) return
      drawn = Date.now()
      redraw()
    }
    const job = store.job({ signal, progress })
    const clock = setTimeout(() => { if (store.view.sheet === 'handout') store.show({ sheet: 'making' }) }, SLOW)
    try {
      const contents = await make(job), made = new Set<Entry>(), file = `${packageName(doc.office, job.language)}.zip`
      now = { made, contents }
      const zip = await packageZip(job, contents, entry => {
        if (now?.entry) made.add(now.entry)
        now = { made, contents, entry }
        redraw()
      })
      signal.throwIfAborted()
      save(zip, file)
      done = { file, contents, doc, job, news }
      // Another office may have come in meanwhile. What went out has nothing to do with its people.
      const { people, given } = store.doc
      if (people.some(person => doc.people.includes(person))) store.change({ given: givenNow(job, piecesIn(contents), given) })
      if (isOpen()) store.show({ sheet: 'ready' })
      else note(both(t => `${t.sheets.ready.h}.`), { label: both(t => t.sheets.ready.steps), act: () => store.show({ sheet: 'ready' }) })
    } catch {
      note(both(t => (signal.aborted ? t.notes.stopped : t.notes.failed)))
      if (store.view.sheet === 'making') store.show({ sheet: 'handout' })
    } finally {
      clearTimeout(clock)
      stopper = now = undefined
      askBeforeLeaving('making', false)
      redraw()
    }
  }

  return {
    now: () => now,
    done: () => done,
    start,
    stop: () => stopper?.abort(),
    label: () => (now ? words().sheets.making.top(percent()) : words().download),
  }
}

/** How far one entry is, below its name. */
export function progressOf(work: Work, entry: Entry, lang: 'ar' | 'en'): Inside {
  const now = work.now(), t = words().sheets.making, isNow = now?.entry === entry, isMade = now?.made.has(entry) ?? false
  const share = isMade ? 1 : isNow && now?.step ? now.step.done / now.step.all : 0
  return h('div', { class: 'd-progress' }, meter(share),
    h('span', {}, isMade ? t.done : isNow && now?.step ? making(now.step)[lang] : t.waiting))
}
