// The front door for lists: whatever a person drops or pastes becomes sheets with rows of text.
import { readColumns, type Reading } from './columns.ts'
import { decode, mend, type Encoding } from './decode.ts'
import { ListError } from './list-error.ts'
import { takePeople } from './people.ts'
import { readRows } from './rows.ts'
import { openXlsx, type Sheet, type Table } from './xlsx.ts'

export type { Sheet, Table } from './xlsx.ts'
/** mended: how many garbled names were repaired. other: the same file, read in another way. Then a person has to say which one can be read. */
export type List = { kind: 'excel' | 'text'; encoding?: Encoding; sheets: Sheet[]; mended: number; other?: List }

const MOST_BYTES = 30_000_000, MOST_SHEETS = 30

/** Opens a file. What it is follows from its first bytes, never from its name. Throws a ListError. */
export async function openList(bytes: Uint8Array): Promise<List> {
  if (!bytes.length) throw new ListError('empty')
  if (bytes.length > MOST_BYTES) throw new ListError('big')
  const starts = (...signs: number[]) => signs.every((sign, i) => bytes[i] === sign)
  if (starts(0x50, 0x4b, 3, 4)) return { kind: 'excel', sheets: await openXlsx(bytes), mended: 0 }
  if (starts(0xd0, 0xcf, 0x11, 0xe0)) throw new ListError(holds(bytes, 'EncryptedPackage') ? 'locked' : 'old-excel')
  if (starts(0x25, 0x50, 0x44, 0x46) || starts(0x89, 0x50, 0x4e, 0x47) || starts(0xff, 0xd8, 0xff)) throw new ListError('not-a-list')
  const { text, encoding, other } = decode(bytes)
  if (/^\s*(<!doctype html|<html|<table|<\?xml|\{\\rtf)/i.test(text)) throw new ListError('old-excel') // web pages named .xls
  return { ...openText(text), encoding, ...(other && { other: { ...openText(new TextDecoder(other).decode(bytes)), encoding: other } }) }
}

/**
 * The sheet with the names, and what its columns are. The one that Excel shows first wins as long as it has half as many names as the
 * fullest one, because last year's list at the back is often longer. A hidden sheet is only taken when no other one has names.
 */
export async function mainSheet({ sheets }: Pick<List, 'sheets'>): Promise<{ sheet: Sheet; table: Table; reading: Reading }> {
  for (const hidden of [false, true]) {
    const read = await Promise.all(sheets.filter(sheet => sheet.hidden === hidden).slice(0, MOST_SHEETS).map(async sheet => {
      const table = await sheet.read(), reading = readColumns(table.rows)
      return { sheet, table, reading, names: takePeople(table.rows, reading).people.filter(({ nameAr, nameEn }) => nameAr || nameEn).length }
    }))
    const most = Math.max(0, ...read.map(({ names }) => names)), best = read.find(({ sheet, names }) => sheet.front && names * 2 >= most) ?? read.find(({ names }) => names === most)
    if (most && best) return { sheet: best.sheet, table: best.table, reading: best.reading }
  }
  throw new ListError('no-names')
}

/** The same for pasted text. */
export function openText(text: string): List {
  let mended = 0
  const rows = readRows(text).map(row => row.map(cell => {
    const better = mend(cell)
    if (better) mended++
    return better ?? cell
  }))
  if (!rows.length) throw new ListError('empty')
  const table: Table = { rows, hiddenRows: 0 }
  return { kind: 'text', sheets: [{ name: '', hidden: false, read: async () => table }], mended }
}

/** Old Excel files hold their names in UTF-16. */
function holds(bytes: Uint8Array, name: string): boolean {
  return new TextDecoder('utf-16le').decode(bytes.subarray(0, 200_000)).includes(name)
}
