// The finished e-mail signature: as HTML to paste, as plain text, and as a file for Outlook.
import { html } from './html.ts'
import type { Page } from './page.ts'
import type { Person } from './person.ts'
import { MESSAGE_SUBJECT, messageLines } from './say.ts'
import { cut, print, type AddressOf, type Clash } from './table.ts'
import { withoutMarks, type Lang } from './text.ts'

export type Signature = {
  html: string
  text: string                          // for programs that take no HTML
  length: 'fine' | 'long' | 'too long'  // Gmail takes 10,000 characters
}

export function signatureOf(page: Page, addressOf: AddressOf): Signature | Clash {
  const cells = cut(page)
  if ('clash' in cells) return cells
  const code = String(print(cells, addressOf))
  return { html: code, text: plainText(page), length: code.length > 10_000 ? 'too long' : code.length > 8_000 ? 'long' : 'fine' }
}

/** Line by line from top to bottom. Texts of one row stand side by side, in the order in which they are read. */
function plainText(page: Page): string {
  const rows = new Map<number, string[]>()
  for (const item of page.items) {
    if (item.kind !== 'text') continue
    const text = withoutMarks(item.lines.map(line => line.text).join(' ')).replaceAll('\u00A0', ' '), y = Math.round(item.box.y)
    rows.set(y, [...(rows.get(y) ?? []), text])
  }
  return [...rows].sort(([a], [b]) => a - b).map(([, texts]) => texts.join(' | ')).join('\n') + '\n'
}

/**
 * A finished message for one person, to copy and paste into a new mail: a few lines, a rule, and below it the signature, which
 * works when it is copied from there.
 */
export function messageFor(person: Person, signature: Signature, language: Lang): { subject: string } & Pick<Signature, 'html' | 'text'> {
  const lang = person.version === 'en' || person.version === 'ar' ? person.version : language, lines = messageLines(person)[lang]
  const paragraphs = lines.map(line => html`<p style="margin:0 0 10px">${line}</p>`)
  const style = 'font-family:Tahoma,Arial,sans-serif;font-size:14px;line-height:22px'
  const words = html`<div dir="${lang === 'ar' ? 'rtl' : 'ltr'}" style="${style}">${paragraphs}<hr></div>`
  return { subject: MESSAGE_SUBJECT[lang], html: String(words) + signature.html, text: [...lines, '--', signature.text].join('\n') }
}

/** A file for the Signatures folder of classic Outlook. It also opens in a browser, ready to copy. */
export const outlookFile = (signature: Signature, title: string): string =>
  String(html`<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>${title}</title></head>
<body>
`) + signature.html + '\n</body></html>\n'
