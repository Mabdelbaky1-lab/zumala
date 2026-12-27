// "Is every column what it says?" The first rows of a list as a table, and above each column what we took it for.
import {
  hiddenRows, INCLUDE_HIDDEN, LEFT_OUT, mendedIn, takePeople, type Both, type Column, type Lang, type Person, type Reading, type Sheet,
  type Table, type Taken, type Use,
} from '../../lib/index.ts'
import { arrows, escape, h, icon, ltr, ROOMY, withFile, words, type Inside } from '../dom.ts'
import { apart, sharing } from './two-in-one.ts'

/** What somebody can choose above a column. Arabic and English are told apart by the letters. */
export const KINDS = [
  'name', 'title', 'dept', 'number', 'mobile', 'phone', 'ext', 'email', 'photo', 'first', 'father', 'grandfather', 'family', 'skip',
] as const
export type ColumnKind = typeof KINDS[number]
/** These can stand there twice, once in each language. */
const IN_BOTH: readonly ColumnKind[] = ['name', 'title', 'dept', 'first', 'father', 'grandfather', 'family']
const ARABIC = /(?=\p{L})\p{Script=Arabic}/u // its letters. ٠١٢ is a number, and that is read from the left

export const kindOf = (use: Use): ColumnKind | 'private' => use.replace(/(Ar|En)$/, '') as ColumnKind | 'private'

/** The language of its cells, or nothing when both are in there. */
function languageIn({ examples }: Column): Lang | undefined {
  const texts = examples.filter(text => /\p{L}/u.test(text)), arabic = texts.filter(text => ARABIC.test(text)).length
  return !texts.length || (arabic && arabic < texts.length) ? undefined : arabic ? 'ar' : 'en'
}

const IN_ONE = {
  name: { ar: 'nameAr', en: 'nameEn' }, title: { ar: 'titleAr', en: 'titleEn' }, dept: { ar: 'deptAr', en: 'deptEn' },
} as const
/** "Name" becomes "Name, Arabic" when all of its cells are Arabic. */
function exact(kind: Use, language: Lang | undefined): Use {
  return language && (kind === 'name' || kind === 'title' || kind === 'dept') ? IN_ONE[kind][language] : kind
}

/** What stands above a closed column: "Name, Arabic". A column with both languages in it is only "Name". */
export const labelOf = (column: Column): Use => exact(kindOf(column.use), languageIn(column))

/** The other column that is this already. Choosing it here takes it away there. */
export function takenAt({ columns }: Reading, kind: ColumnKind, here: number): number | undefined {
  if (kind === 'skip') return undefined
  const mine = languageIn(columns[here]!)
  const at = columns.findIndex((column, i) => {
    const its = languageIn(column), apart = IN_BOTH.includes(kind) && mine && its && mine !== its
    return i !== here && kindOf(column.use) === kind && !apart
  })
  return at < 0 ? undefined : at
}

export function chosenAs(reading: Reading, here: number, kind: ColumnKind): Reading {
  const other = takenAt(reading, kind, here), use = exact(kind, languageIn(reading.columns[here]!))
  return {
    ...reading,
    columns: reading.columns.map((column, i): Column =>
      (i === here ? { ...column, use, because: 'heading' } : i === other ? { ...column, use: 'skip', because: 'heading' } : column)),
  }
}

/** A list that comes in, before anybody has said that it is right. file: nothing when it was pasted. */
export type Coming = {
  file?: string
  sheets: Sheet[]
  sheet: Sheet
  table: Table
  reading: Reading
  /** Rows that are hidden in Excel are taken, too. */
  hidden: boolean
  /** Two people in one cell get a row each. */
  apart?: boolean
  /** The row with the headings, from 1, also while somebody says that it is none. */
  headingRow: number
  taken: Taken
}
export function comingOf(coming: Omit<Coming, 'taken' | 'headingRow'> & { headingRow?: number }): Coming {
  const { people, leftOut } = takePeople(coming.table.rows, coming.reading)
  return {
    ...coming,
    headingRow: coming.headingRow ?? Math.max(1, coming.reading.firstRow),
    taken: { people: coming.apart ? apart(people) : people, leftOut },
  }
}

export type ColumnActs = {
  change(reading: Reading): void
  sheet(sheet: Sheet): void
  includeHidden(): void
  apart(): void
  use(people: Person[]): void
  again(): void
  draw(): void
}
/** What is open here. It belongs to the screen and not to the list. */
export type ColumnView = { menu?: number; leftOut?: boolean }

const ROWS = 13
const cellText = (text: string): Inside => (ARABIC.test(text) ? h('bdi', { lang: 'ar', dir: 'rtl' }, text) : ltr(text))

export function columnsStep(coming: Coming, view: ColumnView, act: ColumnActs): Inside[] {
  const t = words(), { columns: c } = t, lang = t.dir === 'rtl' ? 'ar' : 'en', { file, sheets, table, reading, headingRow, taken } = coming
  const { people, leftOut } = taken, { columns, firstRow } = reading, out = new Set(leftOut.map(({ row }) => row))
  const rows = table.rows.map((cells, i) => ({ cells, row: i + 1 })).slice(firstRow).filter(({ cells }) => cells.some(cell => cell.trim()))
  const seen = rows.slice(0, ROWS), more = people.length - seen.filter(({ row }) => !out.has(row)).length
  const openSheets = sheets.filter(({ hidden }) => !hidden)

  const head = (column: Column, i: number): HTMLElement => {
    const kind = kindOf(column.use)
    if (kind === 'private') return h('th', { scope: 'col' }, h('span', { class: 'f-kind f-locked' }, icon('lock'), c.kinds.private))
    const button = h('button', {
      class: `f-kind${kind === 'skip' ? ' f-off' : ''}`, 'data-key': `kind-${i}`,
      'aria-haspopup': 'listbox', 'aria-expanded': view.menu === i,
      'aria-label': `${column.heading.trim() || i + 1}: ${c.kinds[labelOf(column)]}`,
      onclick: () => {
        view.menu = view.menu === i ? undefined : i
        act.draw()
      },
    }, c.kinds[labelOf(column)], icon('down'))
    return h('th', { scope: 'col' }, button, column.because === 'content' && kind !== 'skip' && h('span', { class: 'f-sure' }, c.sure))
  }
  const cells = (row: string[]): HTMLElement[] => columns.map(({ use }, i) => {
    const text = row[i] ?? ''
    if (use === 'private') return h('td', { class: 'f-hidden' }, text && '••••••••••') // the page does not even hold it
    return h('td', { class: use === 'skip' ? 'f-off' : '' }, cellText(text))
  })

  const told = (text: Both | string, button?: HTMLElement): HTMLElement =>
    h('p', {}, h('span', {}, typeof text === 'string' ? text : text[lang]), button)
  const link = (key: string, text: string, onclick: () => void, given = {}): HTMLElement =>
    h('button', { class: 'link', 'data-key': `column-${key}`, onclick, ...given }, text)
  const double = sharing(people)
  const news = [
    double.length > 0 && told(c.double(double.length), link('apart', c.apart, act.apart)),
    double.length > 0 && h('ul', {}, ...double.slice(0, 3).map(({ nameAr, nameEn = '' }) =>
      h('li', { class: 'f-double' }, cellText(nameAr ?? nameEn)))),
    table.hiddenRows > 0 && told(hiddenRows(table.hiddenRows), link('hidden', INCLUDE_HIDDEN[lang], act.includeHidden)),
    leftOut.length > 0 && told(c.left(leftOut.length), link('left', c.show, () => {
      view.leftOut = !view.leftOut
      act.draw()
    }, { 'aria-expanded': Boolean(view.leftOut) })),
    leftOut.length > 0 && view.leftOut && h('ul', {}, ...leftOut.map(({ row, why }) => {
      const texts = [...new Set((table.rows[row - 1] ?? []).filter((text, i) => text.trim() && columns[i]?.use !== 'private'))]
      return h('li', {},
        h('b', {}, ltr(String(row))),
        h('span', {}, ...texts.slice(0, 4).flatMap(text => [cellText(text), ' '])),
        h('small', {}, LEFT_OUT[why][lang]))
    })),
    table.mended > 0 && told(mendedIn(table.mended)),
  ].filter(one => one !== false)

  const heading = h('input', {
    type: 'checkbox', checked: firstRow >= headingRow, 'data-key': 'column-heading',
    onchange: event => {
      const { checked } = event.target as HTMLInputElement, names = checked ? table.rows[headingRow - 1] : undefined
      act.change({
        firstRow: checked ? headingRow : headingRow - 1,
        columns: columns.map((column, i) => ({ ...column, heading: names?.[i] ?? '' })),
      })
    },
  })
  const count = columns.length
  const beside = [
    h('label', { class: 'f-check' }, heading, c.headingRow(headingRow)),
    more > 0 && h('span', { class: 'hint f-far' }, c.more(more)),
  ]
  const roomy = matchMedia(ROOMY).matches // else the two buttons stand alone at the foot of the window, always in sight
  return [
    h('div', { class: 'f-intro pad' },
      h('h2', { tabindex: -1 }, c.h),
      h('p', {}, ...withFile(file ? c.p(`\u2068${file}\u2069`, people.length, count) : c.pasted(people.length, count))),
      openSheets.length > 1 && file && h('label', { class: 'f-sheet' },
        h('span', {}, ...withFile(`${c.sheets(`\u2068${file}\u2069`)} ${c.sheet}`)),
        h('select', {
          class: 'input', 'data-key': 'column-sheet', value: String(sheets.indexOf(coming.sheet)),
          onchange: event => act.sheet(sheets[Number((event.target as HTMLSelectElement).value)]!),
        }, ...openSheets.map(sheet => h('option', { value: sheets.indexOf(sheet) }, sheet.name))))),
    h('div', { class: 'f-table', tabindex: 0, role: 'region', 'aria-label': c.h, 'data-key': 'column-table' }, h('table', {},
      h('thead', {},
        h('tr', {}, ...columns.map(head)),
        firstRow > 0 && h('tr', { class: 'f-headings' }, ...columns.map(({ heading, use }) =>
          h('td', { class: use === 'skip' ? 'f-off' : '' }, cellText(heading))))),
      h('tbody', {}, ...seen.map(({ cells: row, row: at }, i) =>
        h('tr', { class: `${i % 2 ? '' : 'f-bar'}${out.has(at) ? ' f-out' : ''}` }, ...cells(row)))))),
    news.length > 0 && h('div', { class: 'f-told pad' }, ...news),
    !roomy && h('div', { class: 'f-steps pad' }, ...beside, h('p', { class: 'hint' }, c.never)),
    h('div', { class: 'f-steps f-acts pad' },
      h('button', { class: 'button main', disabled: !people.length, 'data-key': 'column-use', onclick: () => act.use(people) }, c.use),
      h('button', { class: 'button', 'data-key': 'column-again', onclick: act.again }, c.again),
      ...(roomy ? beside : [])),
  ]
}

/** The menu below the button of a column. It stands outside of the table, which would cut it off. */
export function kindMenu(reading: Reading, here: number, act: { choose(kind: ColumnKind): void; close(): void }): HTMLElement {
  const { columns: c } = words(), now = kindOf(reading.columns[here]!.use)
  const options = KINDS.map(kind => h('button', {
    role: 'option', 'data-key': `as-${kind}`, class: kind === now ? 'on' : '',
    tabindex: kind === now ? 0 : -1, 'aria-selected': kind === now,
    onclick: () => act.choose(kind),
  }, h('span', { class: 'f-mark' }, kind === now && icon('tick')), h('span', {}, c.kinds[kind]),
  takenAt(reading, kind, here) !== undefined && kind !== now && h('small', {}, c.elsewhere)))
  const menu = h('div', {
    class: 'pop f-kinds',
    onkeydown: event => {
      if (event.key === 'Tab') act.close()
      else if (!arrows(event, options)) jump(event, options)
    },
    onfocusout: event => {
      const to = event.relatedTarget as Node | null
      if (to && !menu.contains(to) && !(to as Element).closest('.f-kind')) act.close()
    },
  }, h('div', { role: 'listbox', 'aria-label': `${reading.columns[here]!.heading || c.h}` }, ...options), h('p', { class: 'hint' }, c.both))
  escape('kinds', act.close)
  return menu
}

/** A letter goes to the next kind that begins with it, as in every list of a computer. */
function jump({ key }: KeyboardEvent, options: HTMLElement[]): void {
  if ([...key].length !== 1) return
  const at = options.indexOf(document.activeElement as HTMLElement), begins = (one: HTMLElement): boolean =>
    one.innerText.trim().toLowerCase().startsWith(key.toLowerCase())
  ;[...options.slice(at + 1), ...options.slice(0, at + 1)].find(begins)?.focus()
}
