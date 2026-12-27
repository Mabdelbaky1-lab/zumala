// Files that come in and go out: photos, file names, an Excel list, and the project file with everything in it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import type { Change } from '../../src/lib/change.ts'
import { readColumns } from '../../src/lib/columns.ts'
import { contactCard } from '../../src/lib/contact.ts'
import { fileName, unique } from '../../src/lib/files.ts'
import { mainSheet, openList, openText, type List } from '../../src/lib/list.ts'
import { ListError } from '../../src/lib/list-error.ts'
import { rowsOf, takePeople } from '../../src/lib/people.ts'
import { detailsOf, FIELDS, type Field, type Office, type Person } from '../../src/lib/person.ts'
import { matchPhotos } from '../../src/lib/photos.ts'
import { isProject, openProject, saveProject, type Project } from '../../src/lib/project.ts'
import { SAMPLE_OFFICE, SAMPLE_PEOPLE } from '../files/thirty.ts'
import { FIELD_NAMES } from '../../src/lib/say.ts'
import { START, type Settings } from '../../src/lib/settings.ts'
import { newId } from '../../src/lib/staff.ts'
import { writeXlsx } from '../../src/lib/xlsx.ts'
import { ZipWriter } from '../../src/lib/zip.ts'
import { newerIn } from '../browser/old.ts'

const PEOPLE: Person[] = [
  { id: 'p1', nameAr: 'هدى الوراق', nameEn: 'Huda Al-Warraq', number: '0102', email: 'huda.w@example.com' },
  { id: 'p2', nameAr: 'أحمد الخياط', nameEn: 'Ahmad Al-Khayyat', number: '0103', email: 'ahmad@example.com' },
  { id: 'p3', nameEn: 'Shafiq Mondal', number: '0109', photo: 'IMG_2231.JPG' }, // no Arabic name
  { id: 'p4', nameEn: 'Huda Al-Attar', number: '0110' },
]
const bytesOf = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer())

test('a folder of photos finds its people: by number, name in both languages, e-mail, or the name in the list', () => {
  const people = [
    ...PEOPLE, { id: 'p5', nameEn: 'Zahid Rahman', number: 'RY-0120' }, { id: 'p6', nameEn: 'Lama Said', number: '120' },
    { id: 'p7', nameEn: 'Omar Said', number: 'new' },
    { id: 'p8', nameEn: 'Reem Said', number: 'HR/RY-2024-0120' },
  ]
  const owner = (file: string) => [...matchPhotos([file], people).found.keys()][0]
  const cases: [string, string | undefined][] = [
    ['0102.jpg', 'p1'],
    ['102.png', 'p1'],
    ['IMG_0103 (2).jpeg', 'p2'],
    ['photos/staff/0109.JPG', 'p3'],
    ['ry-0120.jpg', 'p5'],
    ['RY0120 Zahid.png', 'p5'],
    ['IMG_RY_0120 (102).jpg', 'p5'],
    ['0120.jpg', 'p6'],
    ['Reem HR RY 2024 0120.jpg', 'p8'],
    ['JD-0121.jpg', undefined],
    ['new.jpg', undefined], // that is no number
    ['هدى الوراق.jpg', 'p1'],
    ['احمد_الخياط.webp', 'p2'],
    ['Al-Khayyat, Ahmad.jpg', 'p2'],
    ['huda.w.png', 'p1'],
    ['img_2231.jpg', 'p3'],
    ['Huda.jpg', undefined],
    ['Huda (0102).jpg', 'p1'],
    ['logo.png', undefined],
    ['.jpg', undefined],
    ['2026.jpg', undefined],
  ]
  for (const [file, id] of cases) assert.equal(owner(file), id, file)
})

test('a folder for each colleague: the folder says whose photo it is, as long as it holds only one', () => {
  const named = (files: string[]) => [...matchPhotos(files, PEOPLE).found].map(([id, file]) => `${id} ${file}`).sort()
  assert.deepEqual(named(['staff/0102/photo.jpg', 'staff/أحمد الخياط/photo.jpg', 'staff/109 Shafiq/IMG_1.jpg']), [
    'p1 staff/0102/photo.jpg', 'p2 staff/أحمد الخياط/photo.jpg', 'p3 staff/109 Shafiq/IMG_1.jpg',
  ])
  assert.deepEqual(matchPhotos(['0102/a.jpg', '0102/b.jpg'], PEOPLE).found, new Map(), 'of two only somebody can say which one')
  assert.deepEqual(named(['0103/0102.jpg']), ['p1 0103/0102.jpg'], 'the name of the file comes first')
  assert.deepEqual(named(['0102 photos/IMG_1.jpg', '0102 photos/Ahmad Al-Khayyat.jpg']), ['p2 0102 photos/Ahmad Al-Khayyat.jpg'])
})

test('what WhatsApp, a screenshot or a second copy writes into a name is no staff number: such a photo is a question', () => {
  const people = Array.from({ length: 60 }, (_, i): Person => ({ id: `p${i + 1}`, nameEn: `Zahid ${'x'.repeat(i)}`, number: String(i + 1) }))
  const sent = [
    'IMG-20261224-WA0007.jpg', 'WhatsApp Image 2026-12-24 at 10.15.32.jpeg', 'WhatsApp Image 2026-12-24 at 10.15.32 (1).jpeg',
    'WhatsApp Image 2026-12-24 at 10.15.32_5f3b1c2d.jpg', 'صورة واتساب بتاريخ ٢٠٢٦-١٢-٢٤ في ١٠.١٥.٣٢_5f3b1c2d.jpg',
    'Screenshot 2026-12-24 at 10.15.32.png', 'Office party 2026-12-24.jpg', 'DSC_9999 (12).jpg',
  ]
  assert.deepEqual(matchPhotos(sent, people), { found: new Map(), unsure: sent.toSorted((a, b) => a.length - b.length) })
  assert.deepEqual(
    [...matchPhotos(['0012 IMG-20261224-WA0007.jpg', '7 (2).jpg'], people).found],
    [['p7', '7 (2).jpg'], ['p12', '0012 IMG-20261224-WA0007.jpg']],
    'but one that somebody wrote in front of it is')
})

test('two photos for one person: one is taken, whatever order the folder has, and the other is a question', () => {
  // The list names IMG_2231.JPG
  const pairs = [['0102.jpg', 'Huda Al-Warraq.jpg'], ['0102.jpg', '0102 (1).jpg'], ['IMG_2231.JPG', '0109.jpg']] as const
  for (const [first, second] of pairs) for (const files of [[first, second], [second, first]]) {
    const { found, unsure } = matchPhotos(files, PEOPLE)
    assert.deepEqual([[...found.values()], unsure], [[first], [second]])
  }
})

test('file names that every system accepts', () => {
  assert.equal(fileName('هدى الوراق'), 'هدى الوراق')
  assert.equal(fileName('../../etc/passwd'), 'etc passwd')
  assert.equal(fileName('a<b>:"c"/d\\e|f?g*.'), 'a b c d e f g')
  assert.deepEqual(
    ['CON', 'com1', 'Con. Adams', 'Conrad', '.hidden', '', '...', 'x'.repeat(200), 'gpj\u202Eexe'].map(name => fileName(name)),
    ['_CON', '_com1', '_Con. Adams', 'Conrad', 'hidden', '_', '_', 'x'.repeat(120), 'gpjexe'])
  const long = '0129 Abdulrahman bin Abdulaziz Al-Sharabati Al-Mubarak Al-Mithal عبد الرحمن بن عبد العزيز الشرباتي المبارك'
  assert.equal(fileName(long), long)
  assert.equal(fileName(`${long} المثال المبارك`), `${long} المثال`, 'one with more than 120 letters ends with a whole word')
  assert.equal(
    fileName(long, ', عيد الأضحى - مربعة'),
    long.replace(' المبارك', ', عيد الأضحى - مربعة'),
    'the day and the shape are never cut away')
  assert.ok(
    new TextEncoder().encode(fileName('عبدالرحمن '.repeat(20), ', عيد الأضحى - مربعة')).length < 250,
    'a file system holds 255 bytes')
  const taken = new Set<string>()
  assert.deepEqual(['Huda', 'huda', 'Huda'].map(name => unique(name, taken)), ['Huda', 'huda 2', 'Huda 3'])
})

const HEADINGS = (language: 'ar' | 'en') =>
  Object.fromEntries(FIELDS.map(field => [field, FIELD_NAMES[field][language]])) as Record<Field, string>
test('out as an Excel file and in again: the same people, with our own headings in both languages', async () => {
  const people = SAMPLE_PEOPLE.filter(({ id }) => !['p18', 'p19'].includes(id)).map(({ sample: _, ...person }, i): Person => ({
    ...person,
    id: `p${i + 1}`,
    deptAr: 'المبيعات',
    deptEn: 'Sales',
    phone: '+966 00 123 4567',
    ext: String(200 + i),
    photo: `${person.number}.jpg`,
  }))
  for (const language of ['ar', 'en'] as const) {
    const { rows } = await (await openList(await writeXlsx(rowsOf(people, HEADINGS(language)), {
      sheet: 'x',
      rtl: language === 'ar',
    }))).sheets[0]!.read()
    assert.deepEqual(takePeople(rows, readColumns(rows)).people, people, language)
  }
})

test('of an Excel file with several sheets the one with the most names is opened first, and the others can be chosen', async () => {
  const sheet = (rows: string[][]) => ({
    name: 'x',
    hidden: false,
    read: async () => openText(rows.map(row => row.join('\t')).join('\n')).sheets[0]!.read(),
  })
  const people = PEOPLE.map(({ nameEn, number }) => [nameEn!, number!])
  const list = {
    sheets: [
      sheet([['Notes'], ['Order new cards in May']]),
      sheet([['Name', 'Staff number'], ...people]),
      sheet([['Name'], ['Huda Al-Warraq']]),
    ],
  } as unknown as List
  const { sheet: main, reading } = await mainSheet(list)
  assert.equal(main, list.sheets[1])
  assert.deepEqual(reading.columns.map(({ use }) => use), ['name', 'number'])
})

test('Arabic from an old Windows and from an old Unix: the encoding is found, and in doubt the other one is offered', async () => {
  const names = async ({ sheets }: List) => {
    const { rows } = await sheets[0]!.read()
    return takePeople(rows, readColumns(rows)).people.map(({ nameAr }) => nameAr)
  }
  const write = (encoding: string, text: string) => {
    const signs = new Map(Array.from({ length: 256 }, (_, byte) => [new TextDecoder(encoding).decode(Uint8Array.of(byte)), byte]))
    return openList(Uint8Array.from(text, sign => signs.get(sign)!))
  }
  const text = 'الاسم,المسمى الوظيفي\nهدى الوراق,مديرة العمليات\nخالد الحداد,مشرف التركيب\n', right = ['هدى الوراق', 'خالد الحداد']
  const [windows, unix, short] = [
    await write('windows-1256', text),
    await write('iso-8859-6', text),
    await write('windows-1256', 'طه\n'),
  ] as [List, List, List]
  assert.deepEqual([windows.encoding, windows.other, await names(windows)], ['windows-1256', undefined, right])
  assert.deepEqual([unix.encoding, unix.other?.encoding, await names(unix)], ['iso-8859-6', 'windows-1256', right])
  assert.deepEqual(
    [await names(short), await names(short.other!)],
    [['طه'], ['ظم']],
    'both can be read, so somebody has to say which one is right')
})

// ---- the project file

// Required: whoever adds something new to a person, a change or the settings hears from "npm run types" that it is missing here
type All<Part extends keyof Settings> = { [Key in Part]: Required<Settings[Key]> }
const SETTINGS: Required<Settings> & All<'signature' | 'card' | 'greeting' | 'certificate'> = {
  colour: '#b3203d',
  second: '#f2b84b',
  plate: true,
  nameInLogo: true,
  signature: { look: 'axis', version: 'en' },
  card: { look: 'axis', version: 'ar', exact: true, format: 'upright', code: 'contact' },
  greeting: {
    look: 'cloth', version: 'both', shape: 'chat', day: 'fitr', dates: { fitr: '2027-03-10' }, dayColours: false, letters: 'kufi',
  },
  certificate: {
    look: 'axis',
    version: 'both',
    kind: 'finished',
    facts: { ar: { course: 'السلامة', hours: '6 ساعات' }, en: { reason: 'Ten years', place: 'Riyadh' } },
    date: '2026-12-23',
    signer: 'p1',
    people: ['p2', 'p3'],
    letters: 'hand',
  },
  texts: { 'greeting.fitr': { greetingAr: 'عيدكم مبارك' }, card: { foundEn: 'Is this your card?' } },
  changes: {
    'card.axis.front': {
      photo: { dx: 3, dy: -2.5, scale: 1.2, color: 'brand', hidden: false, corners: 0.25, oneLine: false } satisfies Required<Change>,
      logo: { hidden: true },
    },
    'card.axis.upright.front': { nameAr: { dy: 1.5 } },
    'greeting.cloth': { greetingAr: { color: '#112233', oneLine: true } },
  },
}
const HUDA: Required<Person> = {
  id: 'p1', nameAr: 'هدى الوراق', nameEn: 'Huda Al-Warraq', titleAr: 'مديرة العمليات', titleEn: 'Operations Manager', deptAr: 'العمليات',
  deptEn: 'Operations', number: '0102', mobile: '+966 00 123 4518', phone: '+966 00 123 4500', ext: '18', email: 'huda.w@example.com',
  photo: 'photo-1', version: 'ar', short: { nameAr: 'هدى', nameEn: 'Huda' }, smaller: true, right: { 'phone.short': '+966 00 123 456' },
  sample: true,
}
const OFFICE: Required<Office> = {
  officeAr: 'غيمة للمظلات', officeEn: 'Ghaima Shades', addressAr: 'شارع المثال 12، الرياض', addressEn: '12 Sample Street, Riyadh',
  web: 'www.example.com', officePhone: '+966 00 123 4500', logo: 'logo-1', home: 'KW', pictureFolder: 'https://www.example.com/mail',
}
const PROJECT: Project = {
  people: [HUDA, ...PEOPLE.slice(1), { id: newId(PEOPLE), nameEn: 'Somebody New' }],
  office: OFFICE,
  settings: SETTINGS,
  given: {
    signature: { day: '2026-12-01', people: PEOPLE, look: 1234567 },
    greeting: { day: '2026-11-30', people: PEOPLE.slice(0, 1), look: 0 },
  },
}

test('a person as a contact: the lines that every phone understands, in the wanted language or in the one that is there', () => {
  const office = { ...SAMPLE_OFFICE, officePhone: '+966 00 123 4500' }
  const huda: Person = { ...PEOPLE[0]!, titleAr: 'مديرة العمليات', titleEn: 'Operations Manager, North', mobile: '+966 00 123 4518' }
  const contact = (person: Person, lang?: 'ar' | 'en') => contactCard(detailsOf(person, office), lang).split('\r\n')
  assert.deepEqual(contact(huda), [
    'BEGIN:VCARD', 'VERSION:3.0', 'N:Al-Warraq;Huda', 'FN:Huda Al-Warraq', 'ORG:Ghaima Shades', 'TITLE:Operations Manager\\, North',
    'TEL;TYPE=CELL:+966001234518', 'EMAIL:huda.w@example.com', 'END:VCARD', '',
  ])
  assert.deepEqual(contact({ ...huda, phone: '+966 00 123 4518', mobile: undefined, email: undefined }, 'ar'), [
    'BEGIN:VCARD', 'VERSION:3.0', 'N:الوراق;هدى', 'FN:هدى الوراق', 'ORG:غيمة للمظلات', 'TITLE:مديرة العمليات',
    'TEL;TYPE=WORK:+966001234518', 'END:VCARD', '',
  ])
  assert.equal(contact(PEOPLE[2]!, 'ar')[3], 'FN:Shafiq Mondal')
  assert.deepEqual(contact({ id: 'p5', number: '0111' }), [''], 'nobody without a name stands in a phone book')
})

test('a project file brings everything back', async () => {
  const file = new Blob([Uint8Array.of(1, 2, 3)])
  const saved = await bytesOf(await saveProject(PROJECT, new Map([['شعار', { file, middle: { x: 0.4, y: 0.3 }, zoom: 1.5 }]])))
  const { project, pictures } = await openProject(saved), logo = pictures.get('شعار')!
  assert.deepEqual(project, PROJECT)
  assert.deepEqual(
    [[...pictures.keys()], logo.middle, logo.zoom, await bytesOf(logo.file)],
    [['شعار'], { x: 0.4, y: 0.3 }, 1.5, Uint8Array.of(1, 2, 3)])
  assert.ok(isProject(saved))
  assert.ok(
    !isProject(await writeXlsx([['x']], { sheet: 'x' })) && !isProject(Uint8Array.of(80, 75)),
    'an Excel file is a ZIP too, and still no project')
  const start: Project = {
    people: SAMPLE_PEOPLE,
    office: SAMPLE_OFFICE,
    settings: { ...START, certificate: { ...START.certificate, signer: '' } }, // nobody signs, and not the general manager
    sample: true,
  }
  assert.deepEqual(
    (await openProject(await bytesOf(await saveProject(start, new Map())))).project,
    start,
    'the sample too, and it is still known as the sample')
})

const open = async (data: unknown) => {
  const zip = new ZipWriter()
  await zip.add({ name: 'project.json', data: typeof data === 'string' ? data : JSON.stringify(data) })
  return openProject(await bytesOf(zip.finish()))
}
test('a project file from a stranger: only what we know, only in the right form', async () => {
  const { project } = await open({
    format: 1,
    office: { officeAr: 7, home: '__proto__', web: 'x'.repeat(5000), evil: 1 },
    people: [
      { id: '<x>', nameEn: ['a'], nameAr: 'هدى', constructor: 1, version: 'evil', smaller: 'yes', short: { evil: 'x' } },
      null,
      'x',
      { id: 'p1', nameAr: 'هدى' },
    ],
    settings: {
      colour: 'red;} body{',
      second: 'url(x)',
      plate: 'yes',
      signature: { look: 5, version: 'evil' },
      card: { format: 'round', code: 'evil' },
      greeting: {
        look: 'cloth', shape: 'round', day: 'evil', dates: { fitr: '2027-99-99', evil: '2027-01-01' }, letters: 'evil', hand: 'yes',
      },
      certificate: { kind: 'evil', letters: ['kufi'], facts: { ar: { reason: 1, evil: 'x' } }, people: 'x', date: 'soon' },
      texts: { card: { foundEn: 'ok', evil: 'x' }, '<b>': { foundEn: 'x' }, constructor: { foundEn: 'x' } },
      changes: {
        'card.weave.front': {
          nameAr: { scale: -1, color: 'url(x)', dx: 1e99, dy: 2, hidden: 'yes', corners: 7 },
          '<b>': { dy: 1 },
          toString: { dy: 1 },
        },
      },
    },
    given: {
      signature: { day: 'soon', people: [], look: 1 },
      card: { day: '2026-12-01', people: 'x', look: 'evil' },
      evil: { day: '2026-12-01' },
    },
    pictures: [{ name: 'x' }],
    sample: 'yes',
  })
  assert.deepEqual(project, {
    office: { web: 'x'.repeat(300) }, people: [{ id: 'p1', nameAr: 'هدى' }, { id: 'p2' }, { id: 'p3' }, { id: 'p10004', nameAr: 'هدى' }],
    settings: {
      ...START,
      greeting: { look: 'cloth', shape: 'square' },
      certificate: { look: 'weave', kind: 'thanks', facts: { ar: {}, en: {} }, people: [] },
      texts: { card: { foundEn: 'ok' } },
      changes: { 'card.weave.front': { nameAr: { dy: 2 } } },
    },
    given: { card: { day: '2026-12-01', people: [], look: 0 } },
  })
  assert.equal(({} as Record<string, unknown>).evil, undefined)
})

test('the switch "Handwritten letters" of version 1.0 becomes the letters of today, and is never written again', async () => {
  const lettersOf = async (saved: object) => {
    const { project: { settings: { greeting, certificate } } } = await open({ format: 1, settings: { greeting: saved, certificate: saved } })
    assert.ok(!('hand' in greeting) && !('hand' in certificate))
    return [greeting.letters, certificate.letters]
  }
  assert.deepEqual(await lettersOf({ hand: true }), ['hand', 'hand'])
  assert.deepEqual(await lettersOf({ hand: false }), [undefined, undefined])
  assert.deepEqual(await lettersOf({ hand: true, letters: 'kufi' }), ['kufi', 'kufi'], 'what was chosen last')
  assert.deepEqual(await lettersOf({ letters: 'hand' }), ['hand', 'hand'])
})

test('a photo in the signature that version 1.0 has saved for its three styles is there in the four new ones, too', async () => {
  const changesOf = async (changes: object) => (await open({ format: 1, settings: { signature: { look: 'axis' }, changes } })).project.settings.changes
  const photo = { hidden: false, corners: 0.5 }, title = { hidden: true }
  const old = { 'signature.weave': { photo }, 'signature.axis': { title, photo }, 'signature.letter': { photo } }
  const all = await changesOf(old)
  assert.deepEqual(all, {
    ...old, ...Object.fromEntries(['awning', 'lines', 'band', 'quiet'].map(id => [`signature.${id}`, { photo }])),
  }, 'and nothing else that was changed on one of them')
  const none = { 'signature.axis': { title, logo: { scale: 1.2 } } }
  assert.deepEqual(await changesOf(none), none, 'without a picture nothing is added')
  const chosen = { ...all, 'signature.band': { logo: { hidden: false } } }
  assert.deepEqual(await changesOf(chosen), chosen, 'what somebody has chosen since then stays')
})

test('a project file that cannot be opened says why', async () => {
  const why = (promise: Promise<unknown>) => promise.then(() => 'opened', error => (error as ListError).trouble)
  assert.equal(await why(open('{')), 'broken')
  assert.equal(await why(open('[]')), 'not-saved-here')
  assert.equal(await why(open({ format: 99 })), 'newer')
  assert.equal(await why(openProject(Uint8Array.of(1, 2, 3))), 'not-saved-here')
})

test('nothing asks for a browser newer than Chrome 110, Firefox 115 and Safari 16', () => {
  // A look-behind in a pattern would stop the whole script, not only its line
  const written = [/\(\?<[=!]/, /\(\?[ims-]+:/, /\bstatic \{/, /\bSymbol\.(async)?[dD]ispose\b/]
  const folder = new URL('../../src/lib/', import.meta.url), found: string[] = []
  for (const name of readdirSync(folder).filter(name => name.endsWith('.ts'))) {
    const code = readFileSync(new URL(name, folder), 'utf8').replace(/\/\*\*[^]*?\*\/|\/\/ .*/g, '')
    for (const newer of [...newerIn(code), ...written.flatMap(pattern => pattern.exec(code)?.[0] ?? [])]) found.push(`${name}: ${newer}`)
  }
  assert.deepEqual(found, [])
})
