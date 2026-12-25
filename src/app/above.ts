// What stands above the page for a while: a message, a sheet, and whatever Escape closes. And the one voice that a screen reader hears.
import type { Both } from '../lib/index.ts'
import { h, toHeading } from './element.ts'

// ---- Escape

const open = new Map<unknown, () => void>()

/**
 * Says how something that is open is closed, and false when it is closed. May be said again at every drawing.
 * Escape closes what was opened last, one thing at a time. Nobody else listens to this key.
 */
export function escape(what: unknown, close: (() => void) | false | undefined): void {
  if (close) open.set(what, close) // what is in there already keeps its place
  else open.delete(what)
  document.addEventListener('keydown', closeLast)
}
function closeLast(event: KeyboardEvent): void {
  const last = [...open].at(-1)
  if (event.key !== 'Escape' || event.isComposing || !last) return // while a word is composed, the key belongs to the keyboard
  event.preventDefault()
  open.delete(last[0])
  last[1]()
}

// ---- The voice

let later = 0
/** Says something to a screen reader, after what it is just saying. */
export function say(text: string): void {
  const region = [...document.querySelectorAll('.heard')].at(-1)! // a sheet has one of its own, because nothing behind it is heard
  region.textContent = ''
  clearTimeout(later)
  later = setTimeout(() => { region.textContent = text }, 100) // else the same words are not heard a second time
}

// ---- A message

/** Both languages stand there and the style sheet shows the right one, so a message can stay while the language changes. */
const inBoth = ({ ar, en }: Both): HTMLElement => h('span', { class: 'both' }, h('span', { lang: 'ar' }, ar), h('span', { lang: 'en' }, en))
const SHORT = 5000, LONG = 10_000 // ms. Whoever has to decide something gets more time.
let shown: { close(): void } | undefined

/** The message at the end of the list, one at a time. It never goes while the pointer or the keyboard is on it. */
export function note(text: Both, button?: { label: Both; act(): void }): { close(): void } {
  shown?.close()
  let from: EventTarget | null = null, end = 0
  const box = h('div', {
    class: 'toast',
    onfocusin: event => { if (!box.contains(event.relatedTarget as Node | null)) from = event.relatedTarget },
  }, inBoth(text), button && h('button', { class: 'link', onclick: () => { close(); button.act() } }, inBoth(button.label)))
  const close = (): void => {
    clearTimeout(end)
    if (shown === message) shown = undefined
    const held = box.contains(document.activeElement)
    box.remove()
    if (held) backTo(from)
  }
  const look = (): void => { if (box.matches(':hover, :focus-within')) end = setTimeout(look, 1000); else close() }
  end = setTimeout(look, button ? LONG : SHORT)
  const message = shown = { close }
  stage().append(box)
  say(text[document.documentElement.lang as keyof Both])
  return message
}

/** Where a message can be seen and pressed: over the page, or in the sheet that lies on it. */
const stage = (): Element => [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.querySelector('#app')!

// ---- A sheet

/**
 * Lays a sheet over the page. The focus goes to its heading, or to what has autofocus, and later back to the opener.
 * closed: is called when the sheet has gone, whoever has closed it.
 * What it looks like is up to its content, which stands in the middle.
 */
export function sheet(
  content: HTMLElement,
  name: string,
  opener: Element | null = document.activeElement,
  closed?: () => void,
): { close(): void } {
  let down: EventTarget | null = null
  const close = (): void => {
    if (!dialog.isConnected) return
    escape(dialog, false)
    dialog.close()
    document.querySelector('#app')!.append(...dialog.querySelectorAll('.toast'))
    dialog.remove()
    document.documentElement.classList.toggle('covered', stage().matches('dialog'))
    backTo(opener)
    closed?.()
  }
  const dialog = h('dialog', {
    class: 'sheet', 'aria-label': name,
    // A click beside the content. Not when somebody has pulled the pointer out of it while selecting a word.
    onpointerdown: event => { down = event.target },
    onclick: event => { if (event.target === dialog && down === dialog) close() },
    oncancel: event => { event.preventDefault(); close() }, // the way back on a phone
    onclose: close,
  }, content, h('p', { class: 'heard', 'aria-live': 'polite' }))
  content.classList.add('box')
  document.body.append(dialog)
  dialog.showModal()
  document.documentElement.classList.add('covered')
  escape(dialog, close)
  const first = dialog.querySelector<HTMLElement>('[autofocus]')
  if (first) first.focus()
  else toHeading(dialog)
  return { close }
}

/** Gives the focus back to a control, also when it was drawn again in the meantime. */
function backTo(control: EventTarget | null): void {
  const known = control instanceof HTMLElement ? control : undefined, key = known?.dataset.key
  const again = key === undefined ? null : document.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)
  const there = known?.isConnected ? known : again
  there?.focus()
  if (!there || document.activeElement !== there) toHeading(document.body)
}
