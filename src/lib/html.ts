// The only file that makes HTML. Whatever a person typed is escaped, because there is no other way in.
import { toDial } from './phone.ts'
import { withoutMarks } from './text.ts'

/** Finished HTML. A plain string is not Html, so the compiler refuses text that nobody escaped. */
export class Html {
  readonly text: string
  constructor(text: string, key: typeof KEY) {
    if (key !== KEY) throw new Error('Use html`…` to make HTML.')
    this.text = text
  }
  toString(): string { return this.text }
}
const KEY = Symbol('html')

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const escape = (value: string): string => value.replace(/[&<>"']/g, sign => ESCAPES[sign]!)

type Value = string | number | Html | Html[]
const print = (value: Value): string => (value instanceof Html ? value.text : Array.isArray(value) ? value.join('') : escape(String(value)))

export const html = (parts: TemplateStringsArray, ...values: Value[]): Html =>
  new Html(parts.reduce((out, part, i) => out + print(values[i - 1]!) + part), KEY)

/** Data for a script inside the page. Without "<" nothing in it can end the script. */
export const jsonForScript = (data: unknown): string =>
  JSON.stringify(data).replace(/[<\u2028\u2029]/g, sign => '\\u' + sign.charCodeAt(0).toString(16).padStart(4, '0'))

/** Three kinds of link and no others, so "javascript:" has no way in. Anything odd stays plain text. */
export function linkFor(text: string, isPhone = text.startsWith('+')): string | undefined {
  const value = withoutMarks(text).replaceAll('\u00A0', ' ').trim()
  const number = isPhone && toDial(value)
  if (number) return 'tel:' + number
  if (/^[^\s@<>"'&?]+@[^\s@<>"'&?]+\.[a-z]{2,}$/i.test(value)) return 'mailto:' + value
  if (/^(https:\/\/)?([a-z\d-]+\.)+[a-z]{2,}(\/[\w\-./]*)?$/i.test(value)) return value.startsWith('https://') ? value : 'https://' + value
  return undefined
}
