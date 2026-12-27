// Painter 2: Page -> nested tables, the only layout that every mail program understands.
// First the page is cut along straight lines, then every piece is printed as a cell.
import { html, type Html } from './html.ts'
import { meet, type Box, type ImageItem, type Item, type Page, type TextItem } from './page.ts'
import { LTR_OFF, LTR_ON } from './text.ts'

/** A cell holds rows, columns, one item, or nothing: then it is a gap. */
export type Cell = { box: Box; fill?: string; rows?: Cell[]; columns?: Cell[]; item?: Item }

/** Two layers that no straight line can part. A mail cannot show them, so the person has to move one of them. */
export type Clash = { clash: [string, string] }

export function cut(page: Page): Cell | Clash {
  let clash: [string, string] | undefined
  const root = divide(page.items, { x: 0, y: 0, w: page.w, h: page.h })
  return clash ? { clash } : root

  function divide(items: Item[], box: Box): Cell {
    const [back, ...rest] = items
    if (!back) return { box }
    if (rest.length && back.kind === 'shape' && same(back.box, box)) return { ...divide(rest, box), box, fill: back.fill }
    if (!rest.length && same(back.box, box)) return { box, item: back }
    const rows = bands(items, 'y', 'h', box)
    if (rows.length > 1) return { box, rows: rows.map(band => divide(band.items, { ...box, y: band.from, h: band.to - band.from })) }
    const columns = bands(items, 'x', 'w', box)
    if (columns.length > 1) {
      return { box, columns: columns.map(band => divide(band.items, { ...box, x: band.from, w: band.to - band.from })) }
    }
    clash ??= overlap(items)
    return { box }
  }
}
const same = (a: Box, b: Box): boolean => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h

type Band = { from: number; to: number; items: Item[] }

/** Groups of layers that no straight line can part, and the gaps between them. */
function bands(items: Item[], at: 'x' | 'y', size: 'w' | 'h', box: Box): Band[] {
  const found: Band[] = []
  let end = box[at]
  for (const item of items.toSorted((a, b) => a.box[at] - b.box[at])) {
    const from = item.box[at], to = from + item.box[size], last = found.at(-1)
    if (last && from < end) {
      last.items.push(item)
      last.to = Math.max(last.to, to)
    } else {
      if (from > end) found.push({ from: end, to: from, items: [] })
      found.push({ from, to, items: [item] })
    }
    end = Math.max(end, to)
  }
  if (end < box[at] + box[size]) found.push({ from: end, to: box[at] + box[size], items: [] })
  for (const band of found) band.items.sort((a, b) => items.indexOf(a) - items.indexOf(b)) // back to front again
  return found
}

function overlap(items: Item[]): [string, string] {
  for (const a of items) for (const b of items) if (a !== b && meet(a.box, b.box)) return [a.id, b.id]
  return [items[0]!.id, items[1]!.id] // a pinwheel: nothing overlaps, and still no line goes through
}

// ---- printing

export type AddressOf = (picture: ImageItem) => string | undefined // where a mail program finds the picture

export function print(cell: Cell, addressOf: AddressOf): Html {
  if (cell.rows) return table(cell.box.w, cell.rows.map(row => html`<tr>${printCell(row, addressOf)}</tr>`), cell.fill)
  const isStrip = cell.columns?.every(({ rows, columns, item }) => !rows && !columns && (!item || item.kind === 'shape'))
  const cells = cell.columns
    ? withoutFeet(cell.columns).map(column => (isStrip && !column.item ? gapIn(column) : printCell(column, addressOf)))
    : printCell(cell, addressOf)
  return table(cell.box.w, html`<tr>${cells}</tr>`, cell.columns && cell.fill)
}

/**
 * The empty row at the foot of a column can go when a neighbour holds the height of the whole row, and a column with one row
 * left needs no table of its own. Both keep a signature with two languages below 8,000 characters. A coloured row stays in its
 * table, or its colour would run down.
 */
function withoutFeet(columns: Cell[]): Cell[] {
  const isGap = ({ rows, columns, item, fill }: Cell) => !rows && !columns && !item && !fill
  if (!columns.some(column => !column.rows && !column.columns)) return columns
  return columns.map(column => {
    if (!column.rows || column.fill || !isGap(column.rows.at(-1)!)) return column
    const rows = column.rows.slice(0, -1), [only, more] = rows
    return only && !more && !only.fill && only.item?.kind !== 'shape' ? only : { ...column, rows }
  })
}

/** dir=ltr on every table: otherwise a mail in Arabic would swap the columns. border=0: Outlook once drew lines without it. */
const table = (w: number, inner: Html | Html[], fill?: string): Html =>
  html`<table role="presentation" cellpadding="0" cellspacing="0" border="0" dir="ltr" width="${w}"${
    fill ? html` bgcolor="${fill}"` : ''} style="border-collapse:collapse">${inner}</table>`

/** Outlook wants sizes as attributes, web mail wants them as a style. So both. */
const sized = ({ w, h }: Box): Html => html`width="${w}" height="${h}" style="width:${w}px;height:${h}px;padding:0;`

/** A gap between coloured cells leaves the height to them. An awning has eleven, and stays below 8,000 characters with them. */
const gapIn = ({ box: { w } }: Cell): Html => html`<td width="${w}" style="width:${w}px;padding:0;font-size:1px;line-height:1px">&nbsp;</td>`

function printCell(cell: Cell, addressOf: AddressOf): Html {
  const { box, item } = cell
  if (cell.rows || cell.columns) {
    return html`<td valign="top" width="${box.w}" style="width:${box.w}px;padding:0">${print(cell, addressOf)}</td>`
  }
  if (item?.kind === 'text') return printText(item)
  const address = item?.kind === 'image' ? addressOf(item) : undefined
  if (item?.kind === 'image' && address) {
    return html`<td valign="top" ${sized(box)}font-size:1px;line-height:1px"><img src="${address}" width="${
    box.w}" height="${box.h}" alt="${item.alt}" border="0" style="display:block"></td>`
  }
  const fill = item?.kind === 'shape' ? item.fill : cell.fill
  return html`<td ${fill ? html`bgcolor="${fill}" ` : ''}${sized(box)}font-size:1px;line-height:1px${
    // Word makes a very low row as tall as a letter unless it is told not to
    box.h < 4 ? ';mso-line-height-rule:exactly' : ''}">&nbsp;</td>`
}

function printText(item: TextItem): Html {
  const { box, size, lead, color, align, link, lines } = item
  const text = lines.map((line, i) => html`${i ? html`<br>` : ''}${withDirection(line.text)}`)
  const inner = link ? html`<a href="${link}" style="color:${color};text-decoration:none">${text}</a>` : text
  const face = html`font-family:${item.font};font-size:${size}px;line-height:${lead}px;mso-line-height-rule:exactly;color:${color}`
  const bold = item.weight > 500 ? ';font-weight:bold' : ''
  return html`<td dir="${lines[0]!.dir}" align="${align}" valign="top" ${sized(box)}${face}${bold}">${inner}</td>`
}

/** The invisible marks become tags, because mail programs keep tags and lose marks. */
function withDirection(text: string): Html[] {
  return text.split(LTR_ON).flatMap((part, i) => {
    if (!i) return [html`${part}`]
    const [inside = '', after = ''] = part.split(LTR_OFF)
    return [html`<span dir="ltr">${inside}</span>`, html`${after}`]
  })
}
