// Every way in which a list can arrive: old and new encodings, garbled letters, separators, Excel files, and files that harm.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decode, isGarbled, mend } from '../../src/lib/decode.ts'
import { mainSheet, openList, openText } from '../../src/lib/list.ts'
import { ListError } from '../../src/lib/list-error.ts'
import { takePeople } from '../../src/lib/people.ts'
import { detailsOf } from '../../src/lib/person.ts'
import { readRows } from '../../src/lib/rows.ts'
import { SAMPLE_OFFICE, SAMPLE_PEOPLE } from '../files/thirty.ts'
import { openXlsx, writeXlsx } from '../../src/lib/xlsx.ts'
import { crc32, openZip, ZipWriter } from '../../src/lib/zip.ts'

const LIST = 'الاسم,الجوال\r\nهدى الحربي,0522000967\r\nأحمد الزهراني,0522000943'

/** Writes windows-1256 bytes, which Node can read but not write. */
const signs1256 = new TextDecoder('windows-1256').decode(Uint8Array.from({ length: 256 }, (_, i) => i))
const in1256 = (text: string) => Uint8Array.from([...text].map(sign => signs1256.indexOf(sign)))
const inUtf16 = (text: string, big = false) => {
  const bytes = new Uint8Array(text.length * 2), view = new DataView(bytes.buffer)
  for (let i = 0; i < text.length; i++) view.setUint16(i * 2, text.charCodeAt(i), !big)
  return bytes
}
const utf8 = (text: string) => new TextEncoder().encode(text)

test('the encoding follows from the bytes', () => {
  const cases: [string, Uint8Array][] = [
    ['utf-8', utf8(LIST)], ['utf-8', utf8('\uFEFF' + LIST)], ['windows-1256', in1256(LIST)],
    ['utf-16le', inUtf16('\uFEFF' + LIST)], ['utf-16be', inUtf16('\uFEFF' + LIST, true)],
    ['utf-16le', inUtf16(LIST)], ['utf-16be', inUtf16(LIST, true)],
  ]
  for (const [name, bytes] of cases) assert.deepEqual(decode(bytes), { text: LIST, encoding: name })
})

test('a Spanish letter in an English list is not taken for Arabic', () => {
  const bytes = Uint8Array.from([...'Name,Title\nJos\u00E9 Mu\u00F1oz,Chef'].map(sign => sign.charCodeAt(0)))
  assert.deepEqual(decode(bytes), { text: 'Name,Title\nJosé Muñoz,Chef', encoding: 'windows-1252' })
})

const as = (encoding: string, bytes: Uint8Array) => new TextDecoder(encoding).decode(bytes)

test('names that another program garbled are repaired', () => {
  // Windows in English reads UTF-8 as windows-1252 (Ù‡Ø¯Ù‰), Windows in Arabic as windows-1256 (ظ‡ط¯ظ‰)
  for (const name of [
    'هدى الحربي', 'نورة', 'عبد الرحمن بن محمد', 'مديرة مكتب، الرياض', 'فهد يوسف الشريف', 'صالح الفلاح', 'محمد حافظ',
    'آلاء إبراهيم', 'Huda هدى', 'مكتب ٢٠٣',
  ]) {
    for (const encoding of ['windows-1252', 'windows-1256']) {
      const garbled = as(encoding, utf8(name))
      assert.equal(mend(garbled), name, `${encoding} ${garbled}`)
      // ح and ف hide an invisible sign, and some programs drop it on the way. At the end of a text a letter may just as well
      // have been cut off, and nobody guesses names.
      const without = garbled.replace(/[\u0080-\u009F\u00AD]/g, '')
      const open = without !== garbled && (/ح$/.test(name) || (/ف$/.test(name) && encoding === 'windows-1252'))
      assert.equal(mend(without), open ? undefined : name, `${encoding}, invisible signs lost: ${garbled}`)
      if (open) assert.ok(isGarbled(without), without)
    }
  }
  // An old Arabic file on an English Windows
  for (const name of ['هدى الحربي', 'نورة', 'عبد الرحمن بن محمد', 'مديرة مكتب، الرياض']) {
    assert.equal(mend(as('windows-1252', in1256(name))), name)
  }
  for (const text of ['Sales – North', 'José Muñoz', 'Head of “People”', 'Al\u00A0Harbi']) {
    assert.equal(mend(as('windows-1252', utf8(text))), text)
  }
})

test('real names and texts are never taken for garbled ones', () => {
  const names = [
    'José Muñoz', 'Zoë', 'هدى', 'Huda', 'Çağrı Öztürk', 'Åsa Öberg', 'Øystein Ødegård', 'Ørsted', 'CAFÉ®', 'MÜ»', '????', '',
    'ط', '3ط،', 'طط', '«ع»', 'أ. د. صالح طلال', 'شركة طلال® للتقنية', 'پروین چنگیزی', 'گلناز ژاله', 'ہما ڈار',
    'م/ هدى – الإدارة', 'ه‍.', 'عُمَر بن عبدالعزيز', 'مكتب ٢٠٣، الدور ٣', 'ظکطشک', 'طط؛',
  ]
  for (const name of names) assert.equal(mend(name), undefined, name)
  const texts = [
    ...SAMPLE_PEOPLE.flatMap(person => Object.values(person)),
    ...Object.values(SAMPLE_OFFICE),
  ].filter(value => typeof value === 'string')
  assert.ok(texts.length > 150)
  for (const text of texts) assert.equal(mend(text), undefined, text)
})

test('what cannot be repaired is at least seen', () => {
  for (const encoding of ['windows-1252', 'windows-1256']) {
    const cut = as(encoding, utf8('عبد الرحمن').slice(0, -1)), short = as(encoding, utf8('حفص')).replace(/[\u0080-\u009F\u00AD]/g, '')
    assert.equal(mend(cut), undefined, cut) // cut in the middle of a letter: a database had only room for so many bytes
    assert.ok(isGarbled(cut), cut)
    assert.ok([undefined, 'حفص'].includes(mend(short)), short) // too little is left to be sure, but never a wrong name
  }
  for (const text of ['عبد الرحمن', 'طلال', 'ط، ظ، ع', 'مكتب ط»', 'José Muñoz', 'Øystein', 'CAFÉ®', 'چنگیز', '', 'Huda']) {
    assert.ok(!isGarbled(text), text)
  }
})

test('a garbled list is repaired as a whole, pasted or in an Excel file, and says how much was repaired', async () => {
  const right = readRows(LIST), garbled = (encoding: string) => right.map(row => row.map(cell => as(encoding, utf8(cell))))
  for (const encoding of ['windows-1252', 'windows-1256']) {
    const pasted = await mainSheet(openText(garbled(encoding).map(row => row.join('\t')).join('\n')))
    assert.deepEqual([pasted.table.rows, pasted.table.mended], [right, 4], encoding)
    const file = await mainSheet(await openList(await writeXlsx(garbled(encoding))))
    assert.deepEqual([file.table.rows, file.table.mended], [right, 4], encoding + ' in Excel')
  }
  const fine = await mainSheet(await openList(await writeXlsx(right)))
  assert.deepEqual([fine.table.rows, fine.table.mended], [right, 0])
  const one = await openText('Name\t' + as('windows-1252', utf8('هدى'))).sheets[0]!.read()
  assert.equal(one.mended, 1)
})

test('rows: tabs, commas, semicolons, quotes and line breaks inside a cell', async () => {
  const want = [['Name', 'Title'], ['Huda "Um Saad"', 'Head of\nsales, Riyadh']]
  assert.deepEqual(readRows('Name\tTitle\r\n"Huda ""Um Saad"""\t"Head of\nsales, Riyadh"\r\n\r\n'), want)
  assert.deepEqual(readRows('Name,Title\n"Huda ""Um Saad""","Head of\nsales, Riyadh"'), want)
  assert.deepEqual(readRows('sep=;\r\nName;Title\r\n"Huda ""Um Saad""";"Head of\nsales, Riyadh";;'), want)
  assert.deepEqual(readRows('a;b,c\nd;e'), [['a', 'b,c'], ['d', 'e']])
  assert.deepEqual(readRows('Huda\nAhmad'), [['Huda'], ['Ahmad']])
  assert.deepEqual(readRows('"Um Saad" Huda\tx\n"never closed\ty'), [['Um Saad Huda', 'x'], ['"never closed', 'y']])
})

test('people without a table: in a message with a number behind each name, or in the "To" line of a mail', () => {
  const message = 'أرقام الموظفين:\nهدى الوراق 0522000967\nأحمد الخياط: \u202a+966 52 200 0955\u202c\n1. Na Li - ٠٥٢٢٠٠٠٩٥٦\nلينا سعيد، 0522000957'
  assert.deepEqual(readRows(message), [
    ['أرقام الموظفين:', ''], ['هدى الوراق', '0522000967'], ['أحمد الخياط', '+966 52 200 0955'], ['1. Na Li', '٠٥٢٢٠٠٠٩٥٦'],
    ['لينا سعيد', '0522000957'],
  ])
  const people = [['Huda Al-Warraq', 'huda@example.com'], ['Al-Khayyat, Ahmad', 'ahmad@example.com'], ['لينا سعيد', 'lina@example.com']]
  assert.deepEqual(readRows(people.map(([name, mail]) => `${name} <${mail}>`).join('; ')), people)
  assert.deepEqual(readRows('Huda Al-Warraq <huda@example.com>, "Al-Khayyat, Ahmad" <ahmad@example.com>,\nلينا سعيد lina@example.com'), people)
  const table = [['Huda Al-Warraq', 'Manager', '0522000967'], ['Na Li', 'Accountant', '0522000955']]
  for (const sign of ['\t', ',', ';', '|']) {
    assert.deepEqual(readRows(table.map(row => row.join(sign)).join('\n')), table, `cells between ${JSON.stringify(sign)} stay cells`)
    assert.deepEqual(readRows(table.map(row => row.slice(1).join(sign)).join('\n')), table.map(row => row.slice(1)))
  }
  assert.deepEqual(readRows('Huda Al-Warraq 0102\nNa Li 0103'), [['Huda Al-Warraq 0102'], ['Na Li 0103']], 'only what is certain')
})

test('names in one line, as a mail or a message lists them, are as many people', () => {
  const three = [['Mohammed Ali'], ['Sara Khan'], ['Khalid bin Omar']], arabic = [['محمد العلي'], ['سارة القحطاني'], ['خالد الحربي']]
  assert.deepEqual(readRows('Mohammed Ali, Sara Khan, Khalid bin Omar'), three)
  assert.deepEqual(readRows('Mohammed Ali; Sara Khan; Khalid bin Omar.\n'), three)
  assert.deepEqual(readRows('محمد العلي، سارة القحطاني، خالد الحربي'), arabic)
  assert.deepEqual(readRows('محمد العلي، سارة القحطاني، وخالد الحربي'), arabic.with(2, ['وخالد الحربي']), 'nobody knows whether this is a name')
  // One person with the details behind the name, or with the family name first
  assert.equal(readRows('Huda Al-Warraq, Sales Manager, Riyadh').length, 1)
  assert.equal(readRows('هدى الوراق، مديرة المبيعات، قسم المبيعات').length, 1)
  assert.equal(readRows('Al-Warraq, Huda').length, 1)
  assert.equal(readRows('هدى الوراق, Huda Al-Warraq').length, 1, 'one person in two languages')
  assert.equal(readRows('Al Harbi, Huda Saad').length, 1)
  assert.equal(readRows('Huda Al-Warraq,0522000967').length, 1)
})

test('rows with an Arabic comma, and columns that are only made of spaces', () => {
  assert.deepEqual(readRows('هدى الوراق، محاسبة، 0522000967\nخالد الحداد، سائق، 0522000968'), [
    ['هدى الوراق', ' محاسبة', ' 0522000967'], ['خالد الحداد', ' سائق', ' 0522000968'],
  ])
  assert.deepEqual(readRows('هدى الوراق\nخالد الحداد\nريم الكيال، أم سعد'), [['هدى الوراق'], ['خالد الحداد'], ['ريم الكيال، أم سعد']])
  const rows = [['Name', 'Job', 'Mobile'], ['Mohammed Ali', 'Accountant', '0522000901'], ['Sara Khan', 'Sales, Riyadh', '0522000902'], ['Lina Hill', '', '0522000903'], ['Omar Said', 'Driver', '']]
  const text = rows.map(row => row.filter(Boolean).join('     ')).join('\n')
  assert.deepEqual(readRows(text), rows, 'what is missing leaves its place empty')
  assert.deepEqual(readRows(text.replaceAll('     ', '  ')), rows)
  assert.deepEqual(readRows('Mohammed Ali     Accountant     0522000901'), [rows[1]])
  assert.deepEqual(readRows('Huda  Al-Warraq\nSara  Khan'), [['Huda  Al-Warraq'], ['Sara  Khan']], 'two spaces inside of a name')
  assert.deepEqual(readRows('Huda Al-Warraq:  0522000967\nSara Khan:  0522000968'), [['Huda Al-Warraq', '0522000967'], ['Sara Khan', '0522000968']])
})

test('a leading zero survives, and Excel’s 9.66E+11 is passed on as it is', () => {
  assert.deepEqual(readRows('0101\t9.66E+11\t0522000967'), [['0101', '9.66E+11', '0522000967']])
})

// ---- Excel

const workbook = async (parts: Record<string, string>) => {
  const zip = new ZipWriter()
  for (const [name, data] of Object.entries(parts)) await zip.add({ name, data })
  return new Uint8Array(await zip.finish().arrayBuffer())
}
const office = (sheet: string, more: Record<string, string> = {}) => workbook({
  'xl/workbook.xml': '<x:workbook xmlns:x="m" xmlns:r="r"><x:sheets><x:sheet name="الموظفون" sheetId="1" r:id="rId7"/><x:sheet name="Old" sheetId="2" state="hidden" r:id="rId8"/></x:sheets></x:workbook>',
  'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId7" Target="worksheets/sheet1.xml"/><Relationship Id="rId8" Target="/xl/worksheets/two.xml"/></Relationships>',
  'xl/worksheets/sheet1.xml': sheet,
  'xl/worksheets/two.xml': '<worksheet><sheetData><row><c><v>1</v></c></row></sheetData></worksheet>',
  ...more,
})
const read = async (bytes: Uint8Array, sheet = 0) => (await openList(bytes)).sheets[sheet]!.read()

test('a number that Excel only showed as ######## is kept as a sign of trouble, and never printed', async () => {
  const { table, reading } = await mainSheet(openText('الرقم الوظيفي\tالاسم\tالجوال\tالهاتف\n########\tهدى الوراق\t########\t9.66E+11\n0102\tماجد السقا\t-\t##\n0103\tعبير النجار\t0522000967\t#\n'))
  const { people } = takePeople(table.rows, reading)
  assert.deepEqual(people.map(({ number, mobile, phone }) => [number, mobile, phone]), [
    ['########', '########', '9.66E+11'], ['0102', undefined, '##'], ['0103', '0522000967', undefined],
  ])
  const { number, mobile, phone } = detailsOf(people[0]!)
  assert.deepEqual([number, mobile, phone], ['', '', ''])
})

test('Excel: shared and inline texts, numbers, formats, dates, merged cells, hidden rows', async () => {
  const bytes = await office(`<worksheet><sheetData>
    <row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="inlineStr"><is><r><t>Mob</t></r><r><t>ile</t></r></is></c><c r="C1" t="str"><f>A1</f><v>No &amp; date</v></c></row>
    <row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2"><v>9.66522000967E11</v></c><c r="C2" s="1"><v>101</v></c><c r="D2" s="2"><v>45210</v></c></row>
    <row r="3" hidden="1"><c r="A3" t="s"><v>1</v></c></row>
    <row r="5"><c r="B5" s="3"><v>522000967</v></c><c r="C5" t="e"><v>#N/A</v></c></row></sheetData>
    <mergeCells><mergeCell ref="A2:A5"/></mergeCells></worksheet>`, {
    'xl/sharedStrings.xml': '<sst><si><t>الاسم</t><rPh sb="0" eb="1"><t>aid</t></rPh></si><si><r><t xml:space="preserve">هدى </t></r><r><t>الحربي_x000D_</t></r></si></sst>',
    'xl/styles.xml': '<styleSheet><numFmts><numFmt numFmtId="164" formatCode="0000"/><numFmt numFmtId="165" formatCode="&quot;0&quot;000000000"/></numFmts><cellStyleXfs><xf numFmtId="9"/></cellStyleXfs><cellXfs><xf numFmtId="0"/><xf numFmtId="164"/><xf numFmtId="14"/><xf numFmtId="165"/></cellXfs></styleSheet>',
  })
  const { rows, hiddenRows } = await read(bytes)
  assert.deepEqual(rows, [
    ['الاسم', 'Mobile', 'No & date', ''], ['هدى الحربي\r', '966522000967', '0101', '2023-10-11'],
    ['هدى الحربي\r', '', '', ''], ['هدى الحربي\r', '0522000967', '', ''],
  ])
  assert.equal(hiddenRows, 1)
  const list = await openList(bytes), everything = await list.sheets[0]!.read(true) // a filter that somebody forgot to clear
  assert.deepEqual([everything.rows.length, everything.rows[2], everything.hiddenRows], [5, ['هدى الحربي\r', '', '', ''], 0])
  assert.deepEqual(list.sheets.map(s => [s.name, s.hidden]), [['الموظفون', false], ['Old', true]])
  assert.deepEqual((await list.sheets[1]!.read()).rows, [['1']])
})

test('Excel files of other programs: notes between the cells, raw text, letters as numbers, yes and no, whole dates', async () => {
  const { rows } = await read(await office(`<worksheet><!-- made by <c> --><sheetData>
    <row>
      <c t="inlineStr"><is><t><![CDATA[Huda & <Co>]]></t></is></c><c t="str"><v>&#1607;&#x62F;&#x649; &nbsp;</v></c>
      <c t="b"><v>1</v></c><c t="b"><v>0</v></c><c t="d"><v>2026-12-24T00:00:00</v></c><c><v>12.5</v></c>
    </row>
    <row><c r="A2" t="s"><v>99</v></c><c r="B2" t="str"><v>x</v></c><c r="ZZZ2" t="str"><v>far away</v></c></row></sheetData>
    <mergeCells><mergeCell ref="B2"/><mergeCell ref="C2:D2"/></mergeCells></worksheet>`))
  assert.deepEqual(rows, [['Huda & <Co>', 'هدى &nbsp;', 'TRUE', 'FALSE', '2026-12-24', '12.5'], ['', 'x', '', '', '', '']])
  const noNumber = await office('<worksheet><sheetData><row><c><v>12 B</v></c><c><v>7.0</v></c></row></sheetData></worksheet>')
  assert.deepEqual((await read(noNumber)).rows, [['12 B', '7']], 'what says that it is a number and is none stays what it is')
})

test('Excel: only its format tells a date from a number', async () => {
  const shown = async (value: number, format: string, book = '') => (await read(await workbook({
    'xl/workbook.xml': `<workbook>${book}<sheets><sheet name="A" sheetId="1"/></sheets></workbook>`,
    'xl/styles.xml': `<styleSheet><numFmts><numFmt numFmtId="164" formatCode="${format}"/></numFmts><cellXfs><xf numFmtId="164"/></cellXfs></styleSheet>`,
    'xl/worksheets/sheet1.xml': `<worksheet><sheetData><row><c><v>${value}</v></c></row></sheetData></worksheet>`,
  }))).rows[0]![0]
  assert.equal(await shown(45210, 'dd/mm/yyyy'), '2023-10-11')
  assert.equal(await shown(45210, '[$-ar-SA]d mmmm yyyy;@'), '2023-10-11')
  assert.equal(await shown(45210, '0 &quot;days&quot;'), '45210', 'letters in quotes are only words')
  assert.equal(await shown(43748, 'dd/mm/yyyy', '<workbookPr date1904="1"/>'), '2023-10-11', 'an old file from a Mac')
})

test('several sheets: the one that is open wins over a longer old one, but not when it holds no names or only a few', async () => {
  const sheet = (names: number) =>
    `<worksheet><sheetData><row>${['الاسم', 'الجوال'].map(cell => `<c t="str"><v>${cell}</v></c>`).join('')}</row>${Array.from({ length: names }, (_, i) => `<row><c t="str"><v>هدى ${'أبتثجحخدذر'[i]}</v></c><c/></row>`).join('')}</sheetData></worksheet>`
  const taken = async (open: number, ...names: number[]) => (await mainSheet(await openList(await workbook({
    'xl/workbook.xml': `<workbook><bookViews><workbookView${open ? ` activeTab="${open}"` : ''}/></bookViews><sheets>${names.map((_, i) => `<sheet name="${i}" sheetId="${i + 1}" r:id="r${i}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships>${names.map((_, i) => `<Relationship Id="r${i}" Target="worksheets/${i}.xml"/>`).join('')}</Relationships>`,
    ...Object.fromEntries(names.map((n, i) => [`xl/worksheets/${i}.xml`, sheet(n)])),
  })))).sheet.name
  assert.equal(await taken(1, 0, 6, 9), '1', 'last year is longer, but this year is open')
  assert.equal(await taken(0, 5, 9), '0', 'Excel says nothing when the first one is open')
  assert.equal(await taken(0, 0, 6, 9), '2', 'the open one only says how to fill in the list')
  assert.equal(await taken(0, 2, 6, 9), '2', 'the open one is a short extra')
})

test('an exported list comes back exactly, and nothing in it can become a formula', async () => {
  const rows = [['الاسم', 'Mobile'], ['هدى "أم سعد" <b>', '+966 52 200 0967'], ['=HYPERLINK("http://x")', '0522000967'], ['@SUM(1)', ' - ']]
  const bytes = await writeXlsx(rows, { rtl: true })
  assert.deepEqual((await read(bytes)).rows, rows)
  const sheet = new TextDecoder().decode(await openZip(bytes).read('xl/worksheets/sheet1.xml'))
  assert.ok(!/<f>|<v>/.test(sheet))
  assert.ok([...sheet.matchAll(/<c [^>]*>/g)].every(([cell]) => cell.includes('t="inlineStr"')))
})

test('files that cannot be read say why', async () => {
  const trouble = (bytes: Uint8Array) =>
    openList(bytes).then(l => l.sheets[0]!.read()).then(() => 'fine', e => (e instanceof ListError ? e.trouble : 'crash: ' + e))
  const old = Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])
  const locked = new Uint8Array(600); locked.set(old); locked.set(inUtf16('EncryptedPackage'), 512)
  const good = await office('<worksheet/>')
  assert.equal(await trouble(new Uint8Array()), 'empty')
  assert.equal(await trouble(old), 'old-excel')
  assert.equal(await trouble(locked), 'locked')
  assert.equal(await trouble(utf8('<html><table>')), 'old-excel')
  assert.equal(await trouble(utf8('%PDF-1.7')), 'not-a-list')
  assert.equal(await trouble(await workbook({ 'word/document.xml': '<w/>' })), 'not-a-list')
  assert.equal(await trouble(await workbook({ 'xl/workbook.xml': '<workbook/>' })), 'empty')
  assert.equal(await trouble(utf8(' \n\t\n')), 'empty')
  assert.equal(await trouble(new Uint8Array(30_000_001).fill(65)), 'big')
  assert.equal(await trouble(good.slice(0, good.length - 30)), 'broken')
  assert.equal(await trouble(good.map((byte, i) => (i > 60 && i < 90 ? 0xff : byte))), 'broken')
  assert.equal(await trouble(await office('<!DOCTYPE x [<!ENTITY a "aaaa">]><worksheet>&a;</worksheet>')), 'broken')
  assert.equal(
    await trouble(await office('<worksheet><sheetData><row r="99999999"><c><v>1</v></c></row></sheetData></worksheet>')),
    'broken')
})

test('too many rows are refused and never cut off, but empty rows do no harm', async () => {
  const lines = (count: number) => Array.from({ length: count }, (_, i) => `هدى ${i},05`).join('\n')
  assert.equal((await openText(lines(10_000)).sheets[0]!.read()).rows.length, 10_000)
  assert.throws(() => openText(lines(10_001)), { trouble: 'big' })
  assert.equal((await openText(lines(3) + '\n,\n"",""'.repeat(9_000)).sheets[0]!.read()).rows.length, 3)
  const sheet = (last: string) =>
    office(`<worksheet><sheetData><row r="1"><c r="A1"><v>7</v></c></row><row r="20000">${last}</row></sheetData></worksheet>`)
  assert.deepEqual((await read(await sheet('<c r="A20000" s="1"/>'))).rows, [['7']])
  await assert.rejects(read(await sheet('<c r="A20000"><v>8</v></c>')), { trouble: 'big' })
})

test('files that were made to freeze the page are stopped', async () => {
  const bomb = await office('<worksheet>' + ' '.repeat(100_000_000) + '</worksheet>')
  assert.ok(bomb.length < 200_000)
  await assert.rejects(read(bomb), { trouble: 'big' })
  const merged = await office(`<worksheet><sheetData><row r="1"><c r="A1"><v>1</v></c></row></sheetData>${'<mergeCell ref="A1:GR10000"/>'.repeat(100_000)}</worksheet>`)
  await assert.rejects(read(merged), { trouble: 'broken' })
  const small = await office(`<worksheet><sheetData><row r="1"><c r="A1" t="str"><v>${'هدى الوراق '.repeat(30)}</v></c></row><row r="10000"><c r="A10000"><v>1</v></c></row></sheetData><mergeCell ref="A1:GR10000"/></worksheet>`)
  assert.ok(small.length < 1000)
  await assert.rejects(read(small), { trouble: 'big' }) // one text that stands in two million cells
})

test('a cell ends after 300 letters, and no list takes much longer than a usual one of its size', async () => {
  const heads = 'Name,Job title,E-mail,Staff number\n'
  const { table } = await mainSheet(openText(`${heads}${'Huda '.repeat(1_000_000)},${'ط¨'.repeat(200)}`))
  assert.deepEqual(table.rows[1]!.map(cell => cell.length), [300, 200, 0, 0]) // letters are counted after garbled ones are put right

  const listOf = (unit: string) => (Array(20).fill(`"a${unit.repeat(280 / unit.length)} b"`).join(',') + '\n').repeat(1000)
  const time = async (act: () => Promise<unknown>) => {
    const start = performance.now()
    await act().catch(error => assert.equal(error.trouble, 'no-names'))
    return performance.now() - start
  }
  const forText = (text: string) => time(async () => mainSheet(openText(text)))
  await forText(listOf('هدى ')) // the first one is always slow
  const usual = await forText(listOf('هدى '))
  for (const unit of ['#', '@', '@.', 'a.', 'x/', '٠', ' ', ',', '(', '-', ':']) {
    for (const text of [heads + unit.repeat(4_000_000), listOf(unit), `a${unit.repeat(100 / unit.length)} b\n`.repeat(9999)])
      assert.ok((await forText(text)) < 30 * usual, unit)
  }
  const sheets = await openXlsx(
    await office('<worksheet><sheetData><row r="1"><c r="A1" t="str"><v>هدى</v></c></row><row r="10000"><c r="A10000"><v>1</v></c></row></sheetData><mergeCell ref="A1:GR10000"/></worksheet>'),
  )
  const opened = await time(() => sheets[0]!.read())
  assert.ok(
    (await time(() => mainSheet({ sheets }))) < 4 * opened,
    'two million cells: to understand them takes no longer than to read them')
})

test('a large file goes into the ZIP in steps, so the page can breathe', async () => {
  const large = new Uint8Array(20 << 20).map((_, i) => i >> 12), zip = new ZipWriter()
  let turns = 0, running = true
  const turn = () => { turns++; if (running) setTimeout(turn, 0) }
  setTimeout(turn, 0)
  await zip.add({ name: 'Staff cards.pdf', data: new Blob([large]) })
  running = false
  assert.ok(turns >= 4, `the page could do something else ${turns} times`)
  assert.equal(crc32(large.subarray(5), crc32(large.subarray(0, 5))), crc32(large), 'two steps give the same number as one')
  const back = openZip(new Uint8Array(await zip.finish().arrayBuffer()))
  assert.ok((await back.read('Staff cards.pdf'))!.every((byte, i) => byte === large[i]), 'and it comes out as it went in')
})

test('what is packed already is not packed again', async () => {
  const sizeOf = async (name: string) => {
    const zip = new ZipWriter()
    await zip.add({ name, data: new Uint8Array(100_000) })
    return zip.finish().size
  }
  for (const kind of ['png', 'jpg', 'jpeg', 'pdf', 'xlsx', 'woff2', 'zumala']) assert.ok(await sizeOf(`a.${kind}`) > 100_000, kind)
  assert.ok(await sizeOf('a.html') < 1000)
})

test('ZIP: Arabic names, right check sums', async () => {
  assert.equal(crc32(utf8('123456789')), 0xcbf43926)
  const zip = new ZipWriter()
  await zip.add({ name: 'هدى الحربي/التوقيع.htm', data: 'نص'.repeat(500) })
  await zip.add({ name: 'هدى الحربي/بطاقة.png', data: Uint8Array.of(1, 2, 3) })
  const bytes = new Uint8Array(await zip.finish().arrayBuffer()), view = new DataView(bytes.buffer)
  const flags = [...bytes.keys()].flatMap(at => (at + 4 > bytes.length ? [] : [0x04034b50, 0x02014b50].flatMap((sign, i) =>
    (view.getUint32(at, true) === sign ? [view.getUint16(at + [6, 8][i]!, true) & 0x0800] : []))))
  assert.deepEqual(flags, [0x0800, 0x0800, 0x0800, 0x0800], 'both headers of both files say that the name is UTF-8, else Windows shows ┘ç╪»┘ë')
  const back = openZip(bytes)
  assert.deepEqual(back.names, ['هدى الحربي/التوقيع.htm', 'هدى الحربي/بطاقة.png'])
  assert.equal(new TextDecoder().decode(await back.read(back.names[0]!)), 'نص'.repeat(500))
  assert.deepEqual([...(await back.read(back.names[1]!))!], [1, 2, 3])
})

test('the limit of a ZIP counts every file in it once, however often it is read', async () => {
  const zip = new ZipWriter()
  for (const name of ['sheet1.xml', 'sheet2.xml']) await zip.add({ name, data: ' '.repeat(600) })
  const back = openZip(new Uint8Array(await zip.finish().arrayBuffer()), 1000)
  for (let i = 0; i < 3; i++) assert.equal((await back.read('sheet1.xml'))!.length, 600)
  for (let i = 0; i < 2; i++) await assert.rejects(back.read('sheet2.xml'), { trouble: 'big' })
  const photos = new ZipWriter()
  await photos.add({ name: 'photo.png', data: new Uint8Array(600) })
  const packed = new Uint8Array(await photos.finish().arrayBuffer())
  await assert.rejects(openZip(packed, 500).read('photo.png'), { trouble: 'big' }) // a photo is not packed again
})
