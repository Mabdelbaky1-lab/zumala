// Reads the simple XML inside an .xlsx file. One pass from start to end, no tree, no entities from outside.
import { ListError } from './list-error.ts'

export type Tag = {
  name: string                                // without its prefix: x:row is row
  opens: boolean
  closes: boolean                             // both for <row/>
  text: string                                // the text between the tag before and this one
  attribute(name: string): string | undefined
}

export function* tagsOf(xml: string): Generator<Tag> {
  let at = 0, text = ''
  for (;;) {
    const start = xml.indexOf('<', at)
    if (start < 0) return
    text += unescape(xml.slice(at, start))
    if (xml.startsWith('<![CDATA[', start)) {
      const end = after(xml, ']]>', start)
      text += xml.slice(start + 9, end - 3)
      at = end
    } else if (xml.startsWith('<!--', start)) at = after(xml, '-->', start)
    else if (xml.startsWith('<?', start)) at = after(xml, '?>', start)
    else if (xml.startsWith('<!', start)) throw new ListError('broken') // Excel never writes a DOCTYPE. Attackers do.
    else {
      at = after(xml, '>', start)
      const inside = xml.slice(start + 1, at - 1), closing = inside.startsWith('/')
      const name = /^\/?(?:[\w.-]+:)?([\w.-]+)/.exec(inside)?.[1] ?? ''
      yield { name, opens: !closing, closes: closing || inside.endsWith('/'), text, attribute: key => attributeOf(inside, key) }
      text = ''
    }
  }
}

function after(xml: string, sign: string, from: number): number {
  const at = xml.indexOf(sign, from)
  if (at < 0) throw new ListError('broken')
  return at + sign.length
}

function attributeOf(tag: string, name: string): string | undefined {
  const start = tag.indexOf(` ${name}="`)
  if (start < 0) return undefined
  const from = start + name.length + 3
  return unescape(tag.slice(from, tag.indexOf('"', from)))
}

const NAMED: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }
const unescape = (text: string): string =>
  !text.includes('&') ? text : text.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w{2,4}));/gi, (all, decimal, hex, name) =>
    name ? NAMED[name] ?? all : String.fromCodePoint(Math.min(0x10ffff, decimal ? +decimal : parseInt(hex, 16))))

export const escapeXml = (text: string): string =>
  text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/[&<>"]/g, sign => `&${{ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot' }[sign]};`)
