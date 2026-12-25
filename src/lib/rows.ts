// Text -> rows of cells: pasted from Excel (tabs) or a CSV file (comma or semicolon).
import { mend } from './decode.ts'
import { ListError } from './list-error.ts'

/** More than any office list needs. More rows are refused and never cut off. Further columns are left out. */
export const MOST_ROWS = 10_000
export const MOST_COLUMNS = 200
const LONGEST = 300 // letters in one cell. More is not a name, a title or an address.
const MOST_LETTERS = 20_000_000 // in all cells together: a merged cell can repeat one text a million times

export function readRows(text: string): string[][] {
  const hint = /^sep=(.)\r?\n/i.exec(text) // Excel writes this line to name the separator
  const body = hint ? text.slice(hint[0].length) : text
  return tidy(split(body, hint?.[1] ?? separatorOf(body)))
}

/** The sign that cuts the most lines into the same number of cells. Signs between quotes do not count. */
function separatorOf(text: string): string {
  const lines = text.slice(0, 50_000).replace(/"(?:[^"]|"")*"/g, 'x').split(/\r\n|\n|\r/).filter(line => line.trim()).slice(0, 50)
  if (lines.some(line => line.includes('\t'))) return '\t'
  const agreement = (sign: string) => {
    const counts = lines.map(line => line.split(sign).length - 1).filter(n => n > 0)
    return Math.max(0, ...counts.map(n => counts.filter(other => other === n).length)) + counts.length / 1000
  }
  return agreement(';') > agreement(',') ? ';' : ','
}

function split(text: string, separator: string): string[][] {
  const rows: string[][] = [[]]
  for (let at = 0; ; ) {
    const [cell, end] = text[at] === '"' ? quoted(text, at, separator) : plain(text, at, separator)
    rows.at(-1)!.push(cell)
    if (end >= text.length) return rows
    if (text[end] === separator) at = end + 1
    else {
      at = end + (text.startsWith('\r\n', end) ? 2 : 1)
      if (at >= text.length) return rows
      if (rows.length === MOST_ROWS) {
        if (text.slice(at).replaceAll(separator, '').replaceAll('"', '').trim()) throw new ListError('big')
        return rows // only empty rows are left
      }
      rows.push([])
    }
  }
}

function plain(text: string, from: number, separator: string): [string, number] {
  let end = from
  while (end < text.length && text[end] !== separator && text[end] !== '\n' && text[end] !== '\r') end++
  return [text.slice(from, end), end]
}

/** A quoted cell may hold line breaks and "" for one quote. A quote that never closes is just a sign. */
function quoted(text: string, from: number, separator: string): [string, number] {
  for (let at = from + 1; ; at += 2) {
    at = text.indexOf('"', at)
    if (at < 0) return plain(text, from, separator)
    if (text[at + 1] === '"') continue
    const [rest, end] = plain(text, at + 1, separator)
    return [text.slice(from + 1, at).replaceAll('""', '"') + rest, end]
  }
}

/** Empty rows at the end and columns that are empty everywhere say nothing. Every row gets the same length. */
export function tidy(rows: string[][]): string[][] {
  let last = rows.length
  while (last && rows[last - 1]!.every(cell => !cell.trim())) last--
  const used = rows.slice(0, last)
  const width = Math.min(MOST_COLUMNS, used.reduce((widest, row) => Math.max(widest, row.findLastIndex(cell => cell.trim()) + 1), 0))
  return used.map(row => Array.from({ length: width }, (_, i) => row[i] ?? ''))
}

/**
 * The last step for every list: garbled letters are put right, and nothing is left that could hold up the page. mended: in how
 * many cells that was needed.
 */
export function mendRows(rows: string[][]): { rows: string[][]; mended: number } {
  let mended = 0, letters = 0
  const right = rows.map(row => row.map(all => {
    const cell = all.slice(0, 2 * LONGEST), better = mend(cell) // a garbled letter takes two places
    letters += cell.length
    if (letters > MOST_LETTERS) throw new ListError('big')
    if (better) mended++
    return (better ?? cell).slice(0, LONGEST)
  }))
  return { rows: right, mended }
}
