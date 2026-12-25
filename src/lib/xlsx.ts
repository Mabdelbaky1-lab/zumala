// Excel files. Reads what a staff list needs: texts, numbers, dates, merged cells. Writes one plain sheet.
import { ListError } from './list-error.ts'
import { MOST_COLUMNS, MOST_ROWS, mendRows, tidy } from './rows.ts'
import { escapeXml, tagsOf } from './xml.ts'
import { openZip, ZipWriter, type Zip } from './zip.ts'

/** mended: how many cells had garbled letters and were repaired. */
export type Table = { rows: string[][]; hiddenRows: number; mended: number }
/**
 * front: the one that Excel shows when the file is opened. read(true) also takes the rows that are hidden in Excel, by a filter
 * for example.
 */
export type Sheet = { name: string; hidden: boolean; front?: boolean; read(withHidden?: boolean): Promise<Table> }

export async function openXlsx(bytes: Uint8Array): Promise<Sheet[]> {
  const zip = openZip(bytes)
  const book = await xml(zip, 'xl/workbook.xml')
  if (!book) throw new ListError('not-a-list')

  const targets = new Map<string, string>()
  for (const tag of tagsOf((await xml(zip, 'xl/_rels/workbook.xml.rels')) ?? ''))
    if (tag.name === 'Relationship' && tag.opens) targets.set(tag.attribute('Id') ?? '', tag.attribute('Target') ?? '')

  let texts: Promise<string[]> | undefined, formats: Promise<Format[]> | undefined, from1904 = false, front = 0
  const sheets: Sheet[] = []
  for (const tag of tagsOf(book)) {
    if (tag.name === 'workbookPr') from1904 = /^(1|true)$/.test(tag.attribute('date1904') ?? '')
    if (tag.name === 'workbookView' && tag.opens) front = Number(tag.attribute('activeTab') ?? 0)
    if (tag.name !== 'sheet' || !tag.opens) continue
    const target = targets.get(tag.attribute('r:id') ?? '') ?? `worksheets/sheet${sheets.length + 1}.xml`
    const path = target.startsWith('/') ? target.slice(1) : 'xl/' + target.replace(/^\.\//, '')
    sheets.push({
      name: tag.attribute('name') ?? '', hidden: (tag.attribute('state') ?? 'visible') !== 'visible', front: sheets.length === front,
      async read(withHidden = false) {
        // All three at once: whichever of them is damaged, its error arrives here and not as one that nobody waits for
        const [sheet = '', known, shown] = await Promise.all([xml(zip, path), texts ??= sharedTexts(zip), formats ??= cellFormats(zip)])
        return readSheet(sheet, known, shown, from1904, withHidden)
      },
    })
  }
  if (!sheets.length) throw new ListError('empty')
  return sheets
}

async function xml(zip: Zip, name: string): Promise<string | undefined> {
  const bytes = await zip.read(name)
  return bytes && new TextDecoder().decode(bytes)
}

/** Excel keeps every text once and lets cells point to it. Small reading aids (rPh) are not part of the text. */
async function sharedTexts(zip: Zip): Promise<string[]> {
  const texts: string[] = []
  let text = '', aid = false
  for (const tag of tagsOf((await xml(zip, 'xl/sharedStrings.xml')) ?? '')) {
    if (tag.name === 'rPh') aid = tag.opens
    if (tag.name === 't' && tag.closes && !tag.opens && !aid) text += tag.text
    if (tag.name === 'si' && tag.closes) { texts.push(signs(text)); text = '' }
  }
  return texts
}
const signs = (text: string): string =>
  text.replace(/_x([\dA-Fa-f]{4})_/g, (_, hex) => String.fromCharCode(parseInt(hex, 16))) // how Excel writes control signs

// ---- numbers: a cell holds 501234567, and its format says that people see 0501234567

type Format = (value: number, from1904: boolean) => string // some old files from a Mac count their days from 1904
const asIs: Format = n => (Number.isInteger(n) ? n.toFixed(0) : String(+n.toPrecision(15)))
const asDate: Format = (days, from1904) => {
  const date = new Date(Date.UTC(1899, 11, 30) + (days + (from1904 ? 1462 : 0)) * 86_400_000)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10)
}

function formatOf(id: number, code: string): Format {
  const zeros = /^(?:"([^"]*)"|\\(.))?([#0]*?)(0+[#0]*)$/.exec(code) // 0000, #0000, "0"000000000, \+000
  if (zeros) return (n, from1904) => (zeros[1] ?? zeros[2] ?? '') + asIs(n, from1904).padStart(zeros[4]!.length, '0')
  const isDate = (id >= 14 && id <= 22) || (id >= 45 && id <= 47) || /[ymd]/i.test(code.replace(/"[^"]*"|\\.|\[[^\]]*\]/g, ''))
  return isDate ? asDate : asIs
}

async function cellFormats(zip: Zip): Promise<Format[]> {
  const codes = new Map<number, string>(), formats: Format[] = []
  let inside = false
  for (const tag of tagsOf((await xml(zip, 'xl/styles.xml')) ?? '')) {
    if (tag.name === 'numFmt' && tag.opens) codes.set(Number(tag.attribute('numFmtId')), tag.attribute('formatCode') ?? '')
    if (tag.name === 'cellXfs') inside = tag.opens
    if (tag.name === 'xf' && tag.opens && inside) {
      const id = Number(tag.attribute('numFmtId') ?? 0)
      formats.push(formatOf(id, codes.get(id) ?? ''))
    }
  }
  return formats
}

// ---- one sheet

const EXCEL_ROWS = 1_048_576 // a sheet cannot have more

function readSheet(xml: string, texts: string[], formats: Format[], from1904: boolean, withHidden: boolean): Table {
  const rows: string[][] = [], hidden = new Set<number>()
  let row = -1, column = -1, type = '', format = asIs, inline = '', merged = 0
  for (const tag of tagsOf(xml)) {
    if (tag.name === 'row' && tag.opens) {
      row = tag.attribute('r') ? Number(tag.attribute('r')) - 1 : row + 1
      column = -1
      if (!(row >= 0 && row < EXCEL_ROWS)) throw new ListError('broken')
      if (/^(1|true)$/.test(tag.attribute('hidden') ?? '')) hidden.add(row)
    } else if (tag.name === 'c' && tag.opens) {
      column = tag.attribute('r') ? columnOf(tag.attribute('r')!) : column + 1
      type = tag.attribute('t') ?? 'n'
      format = formats[Number(tag.attribute('s') ?? 0)] ?? asIs
      inline = ''
    } else if (tag.name === 't' && tag.closes && !tag.opens) inline += tag.text
    else if (tag.closes && !tag.opens && (tag.name === 'v' || tag.name === 'is')) {
      if (row < 0 || !(column >= 0 && column < MOST_COLUMNS)) continue
      const value = tag.name === 'is' ? signs(inline) : valueOf(tag.text, type, texts, format, from1904)
      if (row < MOST_ROWS) (rows[row] ??= [])[column] = value
      else if (value.trim()) throw new ListError('big') // thousands of empty rows that only have a colour are no reason
    } else if (tag.name === 'mergeCell' && tag.opens) {
      merged += spread(rows, tag.attribute('ref') ?? '')
      // Merged areas never overlap, so together they fit into the sheet
      if (merged > MOST_ROWS * MOST_COLUMNS) throw new ListError('broken')
    }
  }
  if (withHidden) hidden.clear()
  const all = Array.from(rows, cells => Array.from(cells ?? [], cell => cell ?? ''))
  const taken = all.filter((_, i) => !hidden.has(i))
  return { ...mendRows(tidy(taken)), hiddenRows: all.filter((cells, i) => hidden.has(i) && cells.some(Boolean)).length }
}

function valueOf(value: string, type: string, texts: string[], format: Format, from1904: boolean): string {
  if (type === 's') return texts[Number(value)] ?? ''
  if (type === 'str') return signs(value)
  if (type === 'e') return '' // #N/A from a broken formula is nothing that belongs on a card
  if (type === 'b') return value === '1' ? 'TRUE' : 'FALSE'
  if (type === 'd') return value.slice(0, 10)
  const number = Number(value)
  return Number.isFinite(number) && value.trim() ? format(number, from1904) : value
}

/** "AB12" is column 27. */
function columnOf(place: string): number {
  let column = 0
  for (const letter of place.replace(/[^A-Z]/g, '')) column = column * 26 + letter.charCodeAt(0) - 64
  return column - 1
}

/**
 * A merged cell holds its text once. Lists often merge one department over ten people, so everyone gets it. Returns the number
 * of cells.
 */
function spread(rows: string[][], area: string): number {
  const [, left, top, right, bottom] = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(area) ?? []
  if (!bottom) return 0
  const from = { row: Number(top) - 1, column: columnOf(left!) }, text = rows[from.row]?.[from.column]
  if (!text) return 0
  const to = { row: Math.min(Number(bottom), rows.length), column: Math.min(columnOf(right!) + 1, MOST_COLUMNS) }
  for (let row = from.row; row < to.row; row++)
    for (let column = from.column; column < to.column; column++) (rows[row] ??= [])[column] ||= text
  return Math.max(0, to.row - from.row) * Math.max(0, to.column - from.column)
}

// ---- writing

/** One sheet, every cell a text. So 0501234567 keeps its zero, and =1+1 is four signs and never a formula. */
export async function writeXlsx(rows: string[][], { sheet = 'Staff', rtl = false } = {}): Promise<Uint8Array> {
  const cell = (text: string) => `<c t="inlineStr" s="1"><is><t xml:space="preserve">${escapeXml(text)}</t></is></c>`
  const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
  const office = 'http://schemas.openxmlformats.org/officeDocument/2006', packed = 'http://schemas.openxmlformats.org/package/2006'
  const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml'
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
  const widths = (rows[0] ?? []).map((_, i) => Math.min(48, Math.max(10, ...rows.map(row => (row[i] ?? '').length + 3))))
  const files = {
    '[Content_Types].xml': `<Types xmlns="${packed}/content-types">`
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
      + '<Default Extension="xml" ContentType="application/xml"/>'
      + `<Override PartName="/xl/workbook.xml" ContentType="${type}.sheet.main+xml"/>`
      + `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="${type}.worksheet+xml"/>`
      + `<Override PartName="/xl/styles.xml" ContentType="${type}.styles+xml"/></Types>`,
    '_rels/.rels': `<Relationships xmlns="${packed}/relationships">`
      + `<Relationship Id="rId1" Type="${office}/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${packed}/relationships">`
      + `<Relationship Id="rId1" Type="${office}/relationships/worksheet" Target="worksheets/sheet1.xml"/>`
      + `<Relationship Id="rId2" Type="${office}/relationships/styles" Target="styles.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${main}" xmlns:r="${office}/relationships"><sheets>`
      + `<sheet name="${escapeXml(sheet.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/styles.xml': `<styleSheet xmlns="${main}"><fonts count="1"><font><sz val="11"/><name val="Arial"/></font></fonts>`
      + '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'
      + '<borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs>'
      + '<cellXfs count="2"><xf/><xf numFmtId="49" applyNumberFormat="1" quotePrefix="1"/></cellXfs></styleSheet>',
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="${main}">`
      + `<sheetViews><sheetView workbookViewId="0"${rtl ? ' rightToLeft="1"' : ''}/></sheetViews>`
      + `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>`
      + `<sheetData>${rows.map(row => `<row>${row.map(cell).join('')}</row>`).join('')}</sheetData></worksheet>`,
  }
  const zip = new ZipWriter()
  for (const [name, data] of Object.entries(files)) await zip.add({ name, data: head + data })
  return new Uint8Array(await zip.finish().arrayBuffer())
}
