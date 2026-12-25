// Staff lists the way offices really have them. README.md says what is the matter with each of them, make.mjs writes them into
// this folder. Everybody is invented. Nobody can be called, because 052 is no mobile code in Saudi Arabia, and nobody has these
// ID numbers, because their check digit is wrong.
import { SAMPLE_PEOPLE } from '../../src/lib/sample.ts'
import { escapeXml } from '../../src/lib/xml.ts'
import { ZipWriter } from '../../src/lib/zip.ts'

// ---- the people

type Colleague = [
  dept: string, nameAr: string, nameEn: string, titleAr: string, titleEn: string,
  mobile: string | number, extension: string, email: string,
]
/**
 * 64 people, as one office typed them over the years: phone numbers in four spellings, names in capitals or in the wrong
 * column, two rows for one person.
 */
const OFFICE: Colleague[] = [
  [
    'الإدارة العليا', 'أ. سلطان عبدالله الدباغ', 'SULTAN ABDULLAH AL-DABBAGH', 'المدير التنفيذي', 'CEO', 522000101, '201',
    's.dabbagh@example.com',
  ],
  [
    '', 'هند  الصراف ', 'Hind Al-Sarraf', 'مديرة مكتب المدير التنفيذي', 'Executive Assistant', '052 200 0102', '202',
    'h.sarraf@example.com',
  ],
  ['الموارد البشرية', 'نورة العطار', 'Noura Al-Attar', 'مديرة الموارد البشرية', 'HR Manager', '0522000103', '210', 'n.attar@example.com'],
  ['', 'د. سارة المنصور', 'Dr. Sarah Almansour', 'أخصائية تطوير', 'L&D Specialist', '٠٥٢٢٠٠٠١٠٤', '211', 's.almansour@example.com'],
  ['', 'ريان الخياط', 'Rayan Al-Khayat', 'أخصائي توظيف', 'Recruiter', '+966 52-200-0105', '212', 'r.khayat@example.com'],
  ['', 'منيرة السقا', 'munira alsaqqa', 'منسقة تدريب', 'Training Coordinator', '00966522000106', '', 'm.saqqa@example.com'],
  ['المالية', 'فيصل الصائغ', 'Faisal Al-Sayegh', 'المدير المالي', 'Finance Manager', 966522000107, '220', 'f.sayegh@example.com'],
  ['', 'أحمد الصفار', 'Ahmed Al-Saffar', 'محاسب أول', 'Senior Accountant', '0522000108', '221', 'a.saffar@example.com'],
  ['', 'احمد الصفار', 'Ahmed Al Saffar', 'محاسب أول', 'Senior Accountant', '0522000108', '221', 'a.saffar@example.com'],
  ['', 'Priya Nair', 'Priya Nair', 'محاسبة', 'Accountant', '0522000109', '222', 'p.nair@example.com'],
  ['', 'جوسلين سانتوس', 'Santos, Joselyn', 'محاسبة', 'Accountant', '0522000110', '', 'j.santos@example.com'],
  ['', 'محـــمد الكيّال', 'Mohammed Al-Kayyal', 'أمين صندوق', 'Cashier', '05220001', '', 'm.kayyal@example.con'],
  ['المبيعات', 'خالد الحداد', 'Khalid Al-Haddad', 'مدير المبيعات', 'Sales Manager', '0522000112', '230', 'k.haddad@example.com'],
  [
    '', 'عبدالرحمن بن عبدالعزيز بن محمد الشرباتي', 'Abdulrahman bin Abdulaziz bin Mohammed Al-Sharabati',
    'مدير حسابات كبار العملاء والقطاع الحكومي', 'Key Accounts and Government Sector Manager', '0522000113', '231',
    'a.sharabati@example.com',
  ],
  ['', 'ماجد البنا / Majed Al-Banna', '', 'مندوب مبيعات', 'Sales Representative', '0522000114 / 0522000214', '', 'm.banna@example.com'],
  ['', 'لمى النجار', 'Lama Alnajjar', 'مندوبة مبيعات', 'Sales Representative', '0522000l15', '', 'l.najjar@ example.com'],
  ['', 'يوسف العطار', 'Yousef Al-Attar', 'مندوب مبيعات', 'Sales Representative', '0522000116', '', 'y.attar.example.com'],
  ['', 'يوسف العطار', 'Yousef Al-Attar', 'مندوب مبيعات', 'Sales Representative', '0522000117', '', 'yousef.attar@example.com'],
  ['', 'بدر الفران', 'Bader Al-Farran', 'مندوب مبيعات', 'Sales Representative', '0522000118', '', 'B.FARRAN@EXAMPLE.COM'],
  ['', 'أنس الحلاق', 'Anas Al-Hallaq', 'منسق مبيعات', 'Sales Coordinator', 522000119, '', 'a.hallaq@example.com'],
  ['', 'ديما الوراق', 'Deema Al-Warraq', 'منسقة مبيعات', 'Sales Coordinator', '0522000120', '', 'd.warraq@example.com'],
  ['التسويق', 'رغد القطان', 'Raghad Al-Qattan', 'مديرة التسويق', 'Marketing Manager', '0522000121', '240', 'r.qattan@example.com'],
  ['', 'عمر الزيات', 'Omar Al-Zayyat', 'مصمم جرافيك', 'Graphic Designer', '0522000122', '', 'o.zayyat@example.com'],
  ['', 'غادة الكاتب', 'Ghada Al-Kateb', 'كاتبة محتوى', 'Content Writer', '0522000123', '', 'g.kateb@example.com'],
  [
    'تقنية المعلومات', 'م. طارق السباك', 'Eng. Tariq Al-Sabbak', 'مدير تقنية المعلومات', 'IT Manager', '0522000124', '250',
    't.sabbak@example.com',
  ],
  ['', 'م. هشام المبرد', 'Eng Hisham Almubarrad', 'مهندس شبكات', 'Network Engineer', '0522000125', '251', 'h.mubarrad@example.com'],
  ['', 'Rahul Menon', '', '', 'Software Developer', '0522000126', '', 'r.menon@example.com'],
  ['', 'أميمة البستاني', 'Omaima Al-Bustani', 'مطورة واجهات', 'Front-end Developer', '0522000127', '', 'o.bustani@example.com'],
  ['', 'فهد الجمّال', 'Fahad Al-Jammal', 'فني دعم', 'Support Technician', '522000128', '', 'f.jammal@example.com'],
  ['المشتريات', 'سعود الطحان', 'Saud Al-Tahhan', 'مدير المشتريات', 'Procurement Manager', '0522000129', '260', 's.tahhan@example.com'],
  ['', 'وفاء الحلواني', 'Wafa Al-Halawani', 'مسؤولة مشتريات', 'Buyer', '0522000130', '', 'w.halawani@example.com'],
  ['', 'ناصر القصاب', 'Nasser Al-Qassab', 'مسؤول مشتريات', 'Buyer', '-', '', 'n.qassab@example.com'],
  ['المستودعات', 'علي الحمال', 'Ali Al-Hammal', 'مشرف المستودع', 'Warehouse Supervisor', '0522000132', '270', 'a.hammal@example.com'],
  ['', 'محمد رفيق', 'Mohammed Rafiq', 'أمين مستودع', 'Storekeeper', '0522000133', '', 'لا يوجد'],
  ['', 'شفيق مندل', 'Shafiq Mondal', 'أمين مستودع', 'Storekeeper', '0522000134', '', ''],
  ['', 'راميش ثابا', 'Ramesh Thapa', 'عامل مستودع', 'Warehouse Worker', '0522000135', '', ''],
  ['', 'بلال أنصاري', 'Bilal Ansari', 'سائق', 'Driver', '0522000136', '', ''],
  ['', 'كمال الدين', 'Kamal Uddin', 'سائق', 'Driver', '0522000137', '', ''],
  [
    'خدمة العملاء', 'ندى الكحال', 'Nada Al-Kahhal', 'مديرة خدمة العملاء', 'Customer Care Manager', '0522000138', '280',
    'n.kahhal@example.com',
  ],
  ['', 'أروى الدلال', 'Arwa Al-Dallal', 'موظفة خدمة عملاء', 'Customer Care Agent', '0522000139', '281', 'a.dallal@example.com'],
  ['', 'جواهر النحاس', 'Jawaher Al-Nahhas', 'موظفة خدمة عملاء', 'Customer Care Agent', '0522000140', '282', 'j.nahhas@example.com'],
  ['', 'ليان الغزال', 'Layan Al-Ghazzal', 'موظفة خدمة عملاء', 'Customer Care Agent', '0522000141', '283', 'l.ghazzal@example.com'],
  ['', 'مشاري اللحام', 'Mishari Al-Lahham', 'موظف خدمة عملاء', 'Customer Care Agent', '05220001422', '284', 'm.lahham@example.com'],
  ['', 'تركي السماك', 'Turki Al-Sammak', 'موظف خدمة عملاء', 'Customer Care Agent', '0522000143', '285', 't.sammak@example.com'],
  ['الفروع', 'عبد الله الخباز', 'Abdullah Al-Khabbaz', 'مدير فرع جدة', 'Jeddah Branch Manager', '0522000144', '', 'a.khabbaz@example.com'],
  [
    '', 'عبدالله الخباز', 'Abdullah Al-Khabbaz', 'مدير فرع الدمام', 'Dammam Branch Manager', '0522000145', '',
    'abdullah.khabbaz@example.com',
  ],
  ['', 'حصة الرسام', 'Hessa Al-Rassam', 'موظفة استقبال', 'Receptionist', '0522000146', '', 'h.rassam@example.com'],
  ['', 'روينا ديزون', 'Rowena Dizon', 'موظفة استقبال', 'Receptionist', '0522000147', '', 'r.dizon@example.com'],
  ['', 'عديل الرحمن', 'Adeel ur Rehman', 'محاسب فرع', 'Branch Accountant', '0522000148', '', 'a.rehman@example.com'],
  ['', 'سهى الجزار', 'Suha Al-Jazzar', 'محاسبة فرع', 'Branch Accountant', '0522000149', '', 's.jazzar@example.com'],
  ['الصيانة', 'صالح المعمار', 'Saleh Al-Memar', 'مشرف الصيانة', 'Maintenance Supervisor', '0522000150', '', 's.memar@example.com'],
  ['', 'جيسون فاركي', 'Jaison Varkey', 'فني تكييف', 'HVAC Technician', '0522000151', '', ''],
  ['', 'محمد سليم', 'Mohammed Salim', 'فني كهرباء', 'Electrician', '0522000152', '', ''],
  ['', 'رشيد كوتي', 'Rashid Kutty', 'فني سباكة', 'Plumber', '0522000153', '', ''],
  ['', 'حمدي النقاش', 'Hamdi Al-Naqqash', 'دهان', 'Painter', '0522000154', '', ''],
  ['الأمن والسلامة', 'مبارك الحارس', 'Mubarak Al-Haris', 'مشرف الأمن', 'Security Supervisor', '0522000155', '', 'm.haris@example.com'],
  ['', 'سالم الغواص', 'Salem Al-Ghawwas', 'حارس أمن', 'Security Guard', '0522000156', '', ''],
  ['', 'فواز المزارع', 'Fawaz Al-Muzari', 'حارس أمن', 'Security Guard', '0522000157', '', ''],
  ['الشؤون القانونية', 'أ. ريم القاضي', 'Reem Al-Qadi', 'مستشارة قانونية', 'Legal Counsel', '0522000158', '290', 'r.qadi@example.com'],
  ['', 'مها الكتبي', 'Maha Al-Kutbi', 'سكرتيرة', 'Secretary', '0522000159', '291', 'm.kutbi@example.com'],
  ['الجودة', 'زياد الميزان', 'Ziyad Al-Mizan', 'مدير الجودة', 'Quality Manager', '0522000160', '', 'z.mizan@example.com'],
  ['', 'ألاء السراج', 'Alaa Al-Siraj', 'أخصائية جودة', 'Quality Specialist', '0522000161', '', 'a.siraj@example.com'],
  ['', 'مؤيد الفخراني', "Mo'ayad Al-Fakhrani", 'مفتش جودة', 'Quality Inspector', '0522000162', '', 'm.fakhrani@example.com'],
  ['', 'دانة الصباغ', 'Dana Al-Sabbagh', 'متدربة', 'Trainee', '0522000163', '', 'd.sabbagh@example.com'],
]
/** Thirty of them whose details are in order, for the lists that have only one thing the matter with them. */
const TEAM = [
  2, 4, 12, 18, 19, 21, 22, 23, 27, 29, 30, 32, 38, 39, 40, 41, 43, 44, 46, 47, 48, 49, 50, 55, 58, 59, 60, 61, 62, 63,
].map((place, i) => {
  const [, nameAr, nameEn, titleAr, titleEn, , , email] = OFFICE[place]!, two = String(i + 1).padStart(2, '0')
  return {
    nameAr: nameAr.replace('أ. ', ''),
    nameEn, titleAr, titleEn,
    number: `01${two}`,
    mobile: `05220002${two}`,
    email: email.toLowerCase(),
  }
})

// ---- the messy list: a title, three sheets, headings in the middle, a total and a line for signatures

type Cell = string | number | Date | { formula: string; value: number }
type Page = { name: string; rows: Cell[][]; hidden?: number[]; more?: string } // hidden: rows that a filter hides, counted from 0
const HEADINGS = [
  'م', 'الاسم', 'Name', 'رقم الموظف', 'رقم الهوية', 'الوظيفة', 'Job Title', 'القسم', 'رقم التواصل', 'تحويلة', 'الايميل',
  'تاريخ المباشرة', 'الراتب الاساسي', 'ملاحظات',
]

function messy(): Cell[][] {
  const rows: Cell[][] = [['شركة ركن المثال للتجارة'], ['كشف الموظفين - محدث ديسمبر 2026'], [], HEADINGS]
  for (const [i, [dept, nameAr, nameEn, titleAr, titleEn, mobile, extension, email]] of OFFICE.entries()) {
    if (i === 38) rows.push([], HEADINGS)                 // printed on two pages, so the headings come again
    if (i === 50) rows.push(['قسم الصيانة والتشغيل'])      // a department in a row of its own
    const number = i === 17 ? '0118' : i === 20 ? 119 : 101 + i // two people have 118, and two have 119
    rows.push([
      i + 1,
      nameAr,
      nameEn,
      number,
      idNumber(100_000_000 + i * 7),
      titleAr,
      titleEn,
      dept,
      mobile,
      extension && Number(extension),
      email,
      new Date(Date.UTC(2021, 0, 1 + i * 13)),
      5000 + i * 100,
      i === 3 ? 'إجازة أمومة' : '',
    ])
  }
  return [
    ...rows,
    ['العدد', { formula: 'COUNTA(B5:B70)-1', value: 64 }],
    [],
    ['', 'إعداد: نورة العطار', '', '', '', '', '', '', 'اعتماد المدير: ................'],
  ]
}
/** Ten digits as on an ID card, but the last one is always one too many. */
function idNumber(first: number): number {
  const sum = [...String(first)].reduce(
    (sum, digit, i) => sum + (i % 2 ? Number(digit) : Math.floor(Number(digit) / 5) + ((Number(digit) * 2) % 10)),
    0)
  return first * 10 + ((10 - (sum % 10) + 1) % 10)
}

// ---- how Excel hands a list over

/** A cell as Excel shows it, and so it arrives when somebody copies it or saves it as CSV. A long number has lost its digits there. */
function shown(cell: Cell = ''): string {
  if (cell instanceof Date) return cell.toISOString().slice(0, 10).split('-').reverse().join('/')
  if (typeof cell === 'object') return String(cell.value)
  return typeof cell === 'number' && cell > 99_999_999_999 ? '9.66522E+11' : String(cell)
}
const copied = (rows: Cell[][]): string[][] =>
  rows.map(row => Array.from({ length: Math.max(...rows.map(row => row.length)) }, (_, i) => shown(row[i])))
const joined = (rows: Cell[][], between: string): string => copied(rows).map(row => row.join(between)).join('\r\n')
const utf8 = (text: string): Uint8Array => new TextEncoder().encode(text)
/** An encoding from before 2000. A sign that it does not know becomes a question mark. */
function old(text: string, encoding: 'windows-1256' | 'iso-8859-6'): Uint8Array {
  const bytes = new Map(Array.from({ length: 256 }, (_, byte) => [new TextDecoder(encoding).decode(Uint8Array.of(byte)), byte]))
  return Uint8Array.from(text, sign => bytes.get(sign) ?? 63)
}
/**
 * Right bytes, read by a program that takes them for something else: «ط®ط§ظ„ط¯» on a Windows in Arabic, "Ø®Ø§Ù„Ø¯" on one in
 * English. room: so many bytes had their place in the database.
 */
const garbled = (text: string, encoding: 'windows-1256' | 'windows-1252', room = Infinity): string =>
  new TextDecoder(encoding).decode(utf8(text).subarray(0, room))

/**
 * An Excel file as Excel writes it: every text is kept once and the cells point to it, a date is a number of days, and a
 * formula stands beside its result.
 */
async function excel(pages: Page[], open = 0): Promise<Uint8Array> {
  const texts = new Map<string, number>()
  const part = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
  const main = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
  const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
  const packed = 'http://schemas.openxmlformats.org/package/2006'
  const type = 'application/vnd.openxmlformats'
  const cellAt = (cell: Cell, at: string): string => {
    if (cell === '') return ''
    if (cell instanceof Date) return `<c r="${at}" s="1"><v>${(cell.getTime() - Date.UTC(1899, 11, 30)) / 86_400_000}</v></c>`
    if (typeof cell === 'object') return `<c r="${at}"><f>${cell.formula}</f><v>${cell.value}</v></c>`
    if (typeof cell === 'number') return `<c r="${at}"><v>${cell}</v></c>`
    if (!texts.has(cell)) texts.set(cell, texts.size)
    return `<c r="${at}" t="s"><v>${texts.get(cell)}</v></c>`
  }
  const sheets = pages.map(({ rows, hidden = [], more = '' }) => {
    const lines = rows.map((row, r) => {
      const cells = row.map((cell, c) => cellAt(cell, `${String.fromCharCode(65 + c)}${r + 1}`)).join('')
      return `<row r="${r + 1}"${hidden.includes(r) ? ' hidden="1"' : ''}>${cells}</row>`
    })
    const view = '<sheetViews><sheetView rightToLeft="1" workbookViewId="0"/></sheetViews>'
    return `${part}<worksheet ${main}>${view}<sheetData>${lines.join('')}</sheetData>${more}</worksheet>`
  })
  const piece = (text: string) => `<t xml:space="preserve">${escapeXml(text)}</t>`
  /** Somebody made the beginning of a few names bold, so these texts come in two pieces. */
  const textOf = (text: string, i: number) =>
    (i % 9 === 4 ? `<r><rPr><b/></rPr>${piece(text.slice(0, 2))}</r><r>${piece(text.slice(2))}</r>` : piece(text))
  const links = [
    ...pages.map((_, i) => ['worksheet', `worksheets/sheet${i + 1}.xml`]),
    ['styles', 'styles.xml'],
    ['sharedStrings', 'sharedStrings.xml'],
  ]
  const parts = [
    ['workbook.xml', 'sheet.main'],
    ...pages.map((_, i) => [`worksheets/sheet${i + 1}.xml`, 'worksheet']),
    ['styles.xml', 'styles'],
    ['sharedStrings.xml', 'sharedStrings'],
  ]
  const relations = (all: string[]) => `<Relationships xmlns="${packed}/relationships">${all.join('')}</Relationships>`

  const zip = new ZipWriter(), add = (name: string, xml: string) => zip.add({ name, data: part + xml })
  await add('[Content_Types].xml', [
    `<Types xmlns="${packed}/content-types"><Default Extension="rels" ContentType="${type}-package.relationships+xml"/>`,
    ...parts.map(([name, kind]) =>
      `<Override PartName="/xl/${name}" ContentType="${type}-officedocument.spreadsheetml.${kind}+xml"/>`),
    '</Types>',
  ].join(''))
  await add('_rels/.rels', relations([`<Relationship Id="rId1" Type="${office}/officeDocument" Target="xl/workbook.xml"/>`]))
  await add('xl/workbook.xml', [
    `<workbook ${main} xmlns:r="${office}"><bookViews><workbookView activeTab="${open}"/></bookViews><sheets>`,
    ...pages.map(({ name }, i) => `<sheet name="${name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`),
    '</sheets></workbook>',
  ].join(''))
  await add('xl/_rels/workbook.xml.rels', relations(links.map(([kind, target], i) =>
    `<Relationship Id="rId${i + 1}" Type="${office}/${kind}" Target="${target}"/>`)))
  await add('xl/styles.xml', [
    `<styleSheet ${main}><fonts count="1"><font/></fonts><fills count="1"><fill><patternFill patternType="none"/></fill></fills>`,
    '<borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs>',
    '<cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="14" applyNumberFormat="1"/></cellXfs></styleSheet>',
  ].join(''))
  await add('xl/sharedStrings.xml', `<sst ${main}>${[...texts.keys()].map((text, i) => `<si>${textOf(text, i)}</si>`).join('')}</sst>`)
  for (const [i, sheet] of sheets.entries()) await zip.add({ name: `xl/worksheets/sheet${i + 1}.xml`, data: sheet })
  return new Uint8Array(await zip.finish().arrayBuffer())
}
/** The beginning of a file from the time before .xlsx. A workbook with a password is wrapped into the same kind of file. */
function compound(stream: 'Workbook' | 'EncryptedPackage'): Uint8Array {
  const file = new Uint8Array(1536), utf16 = (text: string) => Uint8Array.from([...text].flatMap(letter => [letter.charCodeAt(0), 0]))
  file.set([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])
  file.set(utf16('Root Entry'), 1024)
  file.set(utf16(stream), 1024 + 128)
  return file
}

// ---- the files

const HEAD = ['الرقم الوظيفي', 'الاسم', 'Name', 'المسمى الوظيفي', 'Job title', 'الجوال', 'البريد الإلكتروني']
const rowOf = ({ number, nameAr, nameEn, titleAr, titleEn, mobile, email }: typeof TEAM[number]): string[] =>
  [number, nameAr, nameEn, titleAr, titleEn, mobile, email]
const listOf = (from = 0, to = TEAM.length): string[][] => [HEAD, ...TEAM.slice(from, to).map(rowOf)]
/** One name did not fit into the database and lost its last letter in the middle. */
const garbledList = (encoding: 'windows-1256' | 'windows-1252'): string[][] =>
  listOf(0, 10).map((row, r) => row.map((cell, c) => garbled(cell, encoding, r === 4 && c === 1 ? 14 : Infinity)))
const FILTER = '<autoFilter ref="A1:G31"><filterColumn colId="3"><customFilters and="1">'
  + '<customFilter operator="notEqual" val="*مدير*"/></customFilters></filterColumn></autoFilter>'

/** Every list of this folder: its name and its bytes. */
export async function lists(): Promise<Map<string, Uint8Array>> {
  const rows = messy()
  const lastYear = [
    ['الاسم', 'الوظيفة', 'الجوال'],
    ...OFFICE.map(([, name, , title]) => [name.trim(), title, '']),
    ...OFFICE.slice(0, 7).map(([, name, , title]) => [`${name.trim()} السابق`, title, '']),
  ]
  const managers = listOf().flatMap(([, , , title], i) => (title!.includes('مدير') ? [i] : []))
  return new Map<string, Uint8Array>([
    [
      'messy-64.xlsx',
      await excel(
        [
          { name: 'تعليمات', rows: [['تعليمات: يرجى تحديث البيانات قبل نهاية الشهر']] },
          { name: 'الموظفون', rows, more: '<mergeCells count="2"><mergeCell ref="A1:N1"/><mergeCell ref="A2:N2"/></mergeCells>' },
          { name: '2025', rows: lastYear },
        ],
        1),
    ],
    ['messy-64.csv', old(joined(rows, ';'), 'windows-1256')],
    ['messy-64.txt', utf8(joined(rows, '\t'))],
    [
      'three-branches.xlsx',
      await excel([{ name: 'الرياض', rows: listOf(0, 14) }, { name: 'جدة', rows: listOf(14, 23) }, { name: 'الدمام', rows: listOf(23) }]),
    ],
    ['filtered.xlsx', await excel([{ name: 'الموظفون', rows: listOf(), hidden: managers, more: FILTER }])],
    ['windows-1256.csv', old(joined(listOf(0, 12), ';'), 'windows-1256')],
    [
      'which-reading.csv',
      old(
        joined([['الاسم', 'المسمى الوظيفي'], ...SAMPLE_PEOPLE.slice(1, 8).map(({ nameAr = '', titleAr = '' }) => [nameAr, titleAr])], ';'),
        'iso-8859-6'),
    ],
    ['garbled.txt', utf8(joined(garbledList('windows-1256'), '\t'))],
    ['garbled.xlsx', await excel([{ name: 'Sheet1', rows: garbledList('windows-1252') }])],
    ['mobiles-cut.csv', utf8('\uFEFF' + joined(listOf(0, 12).map((row, i) => (i ? row.with(5, '9.66522E+11') : row)), ','))],
    ['mobiles-whole.csv', utf8('\uFEFF' + joined(listOf(0, 12), ','))],
    ['before-2007.xls', compound('Workbook')],
    ['with-password.xlsx', compound('EncryptedPackage')],
  ])
}
