// The door to everything that writes into the page. The screens take their helpers from here.
import { draw, latinDigits, type Both, type Lang, type Page, type Pictures } from '../lib/index.ts'
import { h, type Inside } from './element.ts'
import { TEXTS, type Texts } from './texts.ts'

export { escape, note, say, sheet } from './above.ts'
export { fill, h, isTyping, type Given, type Inside } from './element.ts'
export { circle, icon, marker, sign, type IconName, type Ringed } from './marks.ts'

/** From this width on the paper lies beside the desk. Below it there is one thing at a time. The style sheets know the same number. */
export const ROOMY = '(min-width: 1280px)'

/** Everything that the page says, in its language. */
export const words = (): Texts => TEXTS[document.documentElement.lang as Lang]

/** The same words in both languages, for a message: it can stay on the page while the language changes. */
export const both = (say: (texts: Texts) => string): Both => ({ ar: say(TEXTS.ar), en: say(TEXTS.en) })

/** A phone number, an address: it is read from the left, also inside Arabic, and never broken. */
export const ltr = (text: string): HTMLElement => h('bdi', { dir: 'ltr' }, text)

/** A word in the other language, so that it is spoken by the right voice and stands in the right direction. */
export const other = (text: string, lang: Lang): HTMLElement => h('bdi', { lang, dir: TEXTS[lang].dir }, text)

/** A sentence with the name of a file, which stands between \u2068 and \u2069: no line ends inside "three-branches.xlsx". */
export const withFile = (text: string): Inside[] =>
  text.split(/\u2068(.*?)\u2069/).map((part, i) => (i % 2 ? h('bdi', { class: 'f-file-name' }, part) : part))

/**
 * One of several, each said in a word or two. The chosen one is marked in yellow. name: every choice on the page has its own.
 * With true behind its word an option is grey: something is still missing for it.
 */
export function choice<Value extends string>(
  name: string,
  label: string,
  options: readonly (readonly [value: Value, word: string, isGrey?: boolean])[],
  chosen: Value,
  act: (value: Value) => void,
): HTMLElement {
  const button = (value: Value, disabled = false): HTMLElement => h('input', {
    type: 'radio', name, value, disabled, checked: value === chosen, 'data-key': `${name}-${value}`, onchange: () => act(value),
  })
  return h('fieldset', { class: 'choice' },
    h('legend', {}, label),
    h('div', { class: 'opts' }, ...options.map(([value, text, isGrey]) => h('label', {}, button(value, isGrey), h('span', {}, text)))))
}

/**
 * A number with a button at both sides. less, more and typed give what would come out, or nothing when that would change nothing: then
 * the button is grey, and what was typed gives way to the old text.
 */
export function stepper<Change>(
  key: string, label: string, text: string, [less, more]: readonly [Change | undefined, Change | undefined],
  typed: (n: number) => Change | undefined, act: (change: Change) => void,
): HTMLElement {
  const t = words().slips.part, id = `n-${key}`
  const button = (sign: string, name: string, change: Change | undefined): HTMLElement =>
    h('button', { 'aria-label': name, 'data-key': `${key}${sign}`, disabled: !change, onclick: () => change && act(change) }, sign)
  return h('div', { class: 'field' },
    h('label', { for: id }, label),
    h('div', { class: 'stepper' },
      button('−', t.less(label), less),
      h('input', {
        id, value: text, autocomplete: 'off', inputmode: 'decimal', 'data-key': key, onchange: event => {
          const field = event.currentTarget as HTMLInputElement, n = numberIn(field.value), next = Number.isNaN(n) ? undefined : typed(n)
          if (next) act(next)
          else field.value = text
        },
      }),
      button('+', t.more(label), more)))
}
/** Digits and commas of an Arabic keyboard count too. */
const numberIn = (text: string): number =>
  parseFloat(latinDigits(text).replace(/[,\u060C\u066B]/, '.').replace(/^[^\d.-]+/, ''))

const UPRIGHT = ['ArrowDown', 'ArrowUp'] as const
const SIDEWAYS = { ltr: ['ArrowRight', 'ArrowLeft'], rtl: ['ArrowLeft', 'ArrowRight'] } as const
/**
 * The arrow keys, Home and End inside a group that is one stop for the Tab key: tabs beside each other, a menu, a list of kinds.
 * After the last one comes the first. Gives the control that has the focus now, or nothing when it was another key.
 */
export function arrows(event: KeyboardEvent, group: readonly HTMLElement[], beside = false): HTMLElement | undefined {
  const [forward, backward] = beside ? SIDEWAYS[document.documentElement.dir as 'ltr' | 'rtl'] : UPRIGHT
  const now = group.indexOf(document.activeElement as HTMLElement), last = group.length - 1
  const to = { [forward]: now === last ? 0 : now + 1, [backward]: now <= 0 ? last : now - 1, Home: 0, End: last }[event.key]
  if (to === undefined) return
  event.preventDefault()
  group[to]?.focus()
  return group[to]
}

/**
 * A page as a picture, so many CSS pixels wide and as sharp as this screen can show it. name: what a screen reader says.
 * bleed: how much of the edge that a print shop cuts away is seen too, in the units of the page. The picture is so much larger then.
 */
export function paint(page: Page, pictures: Pictures, width: number, name: string, bleed = 0): HTMLCanvasElement {
  const unit = width / page.w, canvas = draw(page, pictures, { scale: unit * devicePixelRatio, bleed })
  canvas.style.width = `${unit * (page.w + 2 * bleed)}px`
  canvas.style.height = `${unit * (page.h + 2 * bleed)}px`
  canvas.setAttribute('role', 'img')
  canvas.setAttribute('aria-label', name)
  return canvas
}
