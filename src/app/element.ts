// Writes elements into the page, and draws them again without taking anything out of somebody's hands.
// Nothing here builds HTML from text: h() writes every word as text, whatever stands in a list.

export type Inside = Node | string | false | undefined
type Listeners = { [Name in keyof HTMLElementEventMap as `on${Name}`]?: (event: HTMLElementEventMap[Name]) => void }
/**
 * What an element gets. A name that begins with "on" is a listener, every other one an attribute: true writes it without a value,
 * false and undefined leave it out.
 * ontext: what stands in a field, when somebody leaves it or has not typed for a moment. Read the store inside of it, because the list
 * may have changed since the last drawing.
 */
export type Given = Listeners & { ontext?: (text: string) => void } & Record<string, unknown>
type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement

const WRITTEN = 'textarea, input:not([type=checkbox], [type=radio], [type=range], [type=file], [type=date], [type=color])'
const isThere = (one: Inside): one is Node | string => one !== undefined && one !== false
const isField = (element: Element): element is Field => element.matches('input, textarea, select')
/** Does somebody write in a field just now? Then the keys and what is pasted belong to the field. */
export const isTyping = (): boolean =>
  document.activeElement!.matches('textarea, select, input:not([type=checkbox], [type=radio], [type=range], [type=file])')

export function h<Tag extends keyof HTMLElementTagNameMap>(tag: Tag, now: Given = {}, ...inside: Inside[]): HTMLElementTagNameMap[Tag] {
  const element = document.createElement(tag), { value, ...rest } = now
  element.append(...inside.filter(isThere))
  for (const [name, set] of Object.entries(rest)) {
    if (typeof set === 'function' || set === undefined) continue
    const spoken = name.startsWith('aria-') // for a screen reader "false" is an answer: not open, not chosen
    if (set !== false || spoken) element.setAttribute(name, set === true && !spoken ? '' : String(set))
  }
  if (value !== undefined) write(element, String(value)) // at the end, because a slider has to know its limits and a list its lines
  listen(element, now)
  return element
}

/** What the program writes into a field is its default value. So fill() can tell it from what somebody has typed. */
function write(element: HTMLElement, text: string): void {
  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) element.defaultValue = text
  else if (element instanceof HTMLSelectElement) element.value = text
  else element.setAttribute('value', text)
}

const given = new WeakMap<Element, Given>(), waiting = new Map<Element, { timer: number; tell(): void }>()
const MOMENT = 300 // ms without a key

function listen(element: Element, now: Given): void {
  given.set(element, now)
  if (isPressed === undefined) watchPresses()
  for (const name of Object.keys(now).filter(name => typeof now[name] === 'function')) {
    for (const type of name === 'ontext' ? ['input', 'change'] : [name.slice(2)]) element.addEventListener(type, hear)
  }
}

/** The only listener of every element. It asks what the last drawing has said, so what an element does can change while it stays there. */
function hear(this: Element, event: Event): void {
  if (event.type === 'change' && left.length && isField(this) && !this.matches(WRITTEN)) {
    // The text of the field before belongs to what was chosen until now. Drawing it takes the new choice back for a moment.
    const { value } = this, { checked } = this as HTMLInputElement
    settle()
    if ('checked' in this) this.checked = checked
    else this.value = value
    if (this instanceof HTMLInputElement && this.type === 'date') this.value = value
  }
  const now = given.get(this), act = now?.[`on${event.type}`] as ((event: Event) => void) | undefined
  const tell = (): void => given.get(this)?.ontext?.((this as Field).value)
  if ((event.type === 'change' || event.type === 'blur') && this.matches(WRITTEN)) {
    if (event.type === 'change') {
      clearTimeout(waiting.get(this)?.timer)
      waiting.delete(this)
    }
    return whenLeft(() => {
      if (event.type === 'change') tell()
      act?.({ type: event.type, target: this, currentTarget: this } as unknown as Event) // the real one has no target any more
    })
  }
  if (now?.ontext && event.type === 'input') {
    clearTimeout(waiting.get(this)?.timer)
    waiting.set(this, { tell, timer: setTimeout(() => { waiting.delete(this); tell() }, MOMENT) })
  }
  act?.(event)
}

// ---- Leaving a field

/**
 * A browser says that a text has changed before it moves the focus. Whatever is drawn anew in that moment takes the next field away
 * from under the Tab key, and the button away from under the mouse. So this waits until the focus has arrived, or until the press is
 * complete: Safari gives a button no focus, and forgets a press on something that was replaced meanwhile. What the button does still
 * comes after the text.
 */
const left: (() => void)[] = []
let isPressed: boolean | undefined
const PRESS = 1000 // ms. The end of a press can be missed, when it lies outside of the window.
let late: number | undefined
const settle = (): void => {
  clearTimeout(late) // else it would end in the middle of the next press
  for (const act of left.splice(0)) act()
}
/** As soon as this event is over, and sooner than a clock would do it. */
let soon: MessagePort | undefined
/** Somebody goes to another window in the middle of a word. No field says so, and the other window may show the same list. */
function sayAll(): void {
  settle()
  for (const [field, { timer, tell }] of [...waiting]) {
    clearTimeout(timer)
    waiting.delete(field)
    tell()
  }
}

function whenLeft(act: () => void): void {
  left.push(act)
  if (isPressed) {
    clearTimeout(late)
    late = setTimeout(settle, PRESS)
  }
  else soon!.postMessage(0)
}
function watchPresses(): void {
  isPressed = false
  const { port1, port2 } = new MessageChannel()
  port1.onmessage = () => { if (!isPressed) settle() } // else the end of the press does it
  soon = port2
  addEventListener('pointerdown', () => { isPressed = true }, true)
  for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => { isPressed = false; port2.postMessage(0) }, true)
  // A choice is already made when its click is heard, and a drawing would take it back. There the text comes with the choice, see hear().
  addEventListener('click', ({ target }) => { if (!(target as Element).closest?.('label, input, select, summary')) settle() }, true)
  addEventListener('submit', settle, true)
  addEventListener('blur', ({ target }) => { if (target === window) sayAll() })
}

// ---- Drawing again

/**
 * Gives a place its new content. The control that has the focus stays, when the new content has one with the same data-key: with its
 * cursor, with what is typed in it, and with everything around it that is scrolled. When there is none, the nearest heading takes the
 * focus. A node that is in the place already may be given again, and nothing happens to it.
 */
export function fill(place: HTMLElement, ...inside: Inside[]): void {
  const nodes = inside.filter(isThere).map(one => (typeof one === 'string' ? document.createTextNode(one) : one))
  const held = document.activeElement
  if (!(held instanceof HTMLElement) || held === place || !place.contains(held)) return arrange(place, nodes)
  if (nodes.some(node => node.contains(held))) return arrange(place, nodes) // it is given again

  const next = held.dataset.key === undefined ? undefined : withKey(held.dataset.key, nodes)
  if (!next) {
    arrange(place, nodes)
    return toHeading(place)
  }
  const old = wayTo(held, place), fresh = wayTo(next), settle = isField(held) && isField(next) ? memoryOf(held, next) : undefined
  const stays = tagsOf(old) === tagsOf(fresh) && !held.matches('canvas, iframe') // what these two show is neither an attribute nor a child
  if (stays) graft(place, nodes, old, fresh)
  else {
    arrange(place, nodes)
    next.focus({ preventScroll: true })
  }
  settle?.(stays ? held as Field : next as Field)
}

function withKey(key: string, nodes: Node[]): HTMLElement | undefined {
  const find = `[data-key="${CSS.escape(key)}"]`
  for (const node of nodes) {
    const found = node instanceof HTMLElement && (node.matches(find) ? node : node.querySelector<HTMLElement>(find))
    if (found) return found
  }
}

/**
 * Puts these nodes into the place. What is there already is not moved: a node that leaves the page for a moment loses its focus and how
 * far it was scrolled.
 */
function arrange(place: Node, nodes: Node[]): void {
  const stay = new Set(nodes)
  for (const old of [...place.childNodes]) if (!stay.has(old)) old.remove()
  let at = place.firstChild
  for (const node of nodes) {
    if (node === at) at = at.nextSibling
    else place.insertBefore(node, at)
  }
}

/** Every element from the place, or from the top, down to this one. */
function wayTo(element: Element, place: Element | null = null): Element[] {
  const way: Element[] = []
  for (let at: Element | null = element; at && at !== place; at = at.parentElement) way.unshift(at)
  return way
}
const tagsOf = (way: Element[]): string => way.map(({ tagName }) => tagName).join()

/** The elements on the way to the focus stay on the page and become what the new ones are. Everything around them is replaced. */
function graft(place: Element, nodes: Node[], old: Element[], fresh: Element[]): void {
  let parent = place, around = nodes
  old.forEach((stays, i) => {
    const next = fresh[i]!, inside = [...next.childNodes]
    arrange(parent, around.map(node => (node === next ? stays : node)))
    for (const name of ['class', 'style', ...Object.keys(given.get(stays) ?? {})]) if (!next.hasAttribute(name)) stays.removeAttribute(name)
    for (const { name, value } of next.attributes) stays.setAttribute(name, value)
    listen(stays, given.get(next) ?? {})
    parent = stays
    around = inside
  })
  arrange(parent, around)
}

/**
 * Looks at a field before the drawing, and gives back what puts everything right afterwards. What somebody has typed stays, unless the
 * program now writes something else than before.
 */
function memoryOf(old: Field, next: Field): (field: Field) => void {
  const typed = 'defaultValue' in old && 'defaultValue' in next && old.value !== old.defaultValue && next.defaultValue === old.defaultValue
  const text = typed ? old.value : next.value, checked = 'checked' in next && next.checked
  const [from, to] = 'selectionStart' in old ? [old.selectionStart, old.selectionEnd] : []
  return field => {
    if ('checked' in field) field.checked = checked
    if (field === old && field.value === text) return // nothing is touched, also not a letter that is only half typed
    field.value = text
    if (typeof from === 'number' && 'setSelectionRange' in field) field.setSelectionRange(from, to!)
  }
}

/** The focus is never nowhere. */
export function toHeading(place: Element): void {
  for (let at: Element | null = place; at; at = at.parentElement) {
    const heading = [...at.querySelectorAll<HTMLElement>('h1, h2, h3')].find(({ offsetParent }) => offsetParent)
    if (heading) return enter(heading)
  }
}
function enter(heading: HTMLElement): void {
  heading.tabIndex = -1 // it can take the focus, but the Tab key does not stop there
  heading.focus()
}
