// Which column is what. First by the heading, in Arabic or English; if there is none, by what the cells hold.
import { isGarbled, wasArabic } from './decode.ts'
import type { Field } from './person.ts'
import { looksLikePhone, readPhone } from './phone.ts'
import { fold, hasArabic, hasLatin, splitName } from './text.ts'

/**
 * What a column can be used for. A field with a language takes the cell as it is. The others (name, title, dept and
 * the parts of a name) look at the letters of each cell and put it into the Arabic or the English field.
 * private: national ID, salary and the like. These never leave the file, whatever the person chooses later.
 */
export type Use = Field | 'name' | 'title' | 'dept' | NamePart | 'skip' | 'private'
export const NAME_PARTS = ['first', 'father', 'grandfather', 'family'] as const
export type NamePart = typeof NAME_PARTS[number]

export type Column = {
  use: Use
  heading: string                    // as it stands in the file
  because: 'heading' | 'content' | 'nothing'
  examples: string[]                 // the first cells, so that a person can check the choice
}
export type Reading = { firstRow: number; columns: Column[] } // firstRow: where the people begin

/** Every heading we know. Written as people write them: fold() removes ال, hamza, vowel signs and punctuation. */
const HEADINGS: [Use, string][] = [
  ['name', `
    الاسم | الاسم الكامل | الاسم الثلاثي | الاسم الرباعي | اسم الموظف | اسم الموظفة | اسم الموظف كامل | اسم المنسوب |
    اسم المتدرب | اسم الطالب | اسم المشارك | الموظف | الموظفة |
    name | full name | employee name | staff name | display name | employee | trainee name | participant name |
    attendee name | name of employee`],
  ['first', 'الاسم الأول | first name | given name | forename'],
  ['father', 'اسم الأب | الاسم الثاني | second name | middle name | father name | fathers name'],
  ['grandfather', 'اسم الجد | الاسم الثالث | third name | grandfather name'],
  ['family', 'اسم العائلة | العائلة | اللقب | الاسم الأخير | الاسم الرابع | last name | family name | surname | family'],
  ['title', `
    المسمى الوظيفي | المسمى | الوظيفة | المنصب | المهنة | الوظيفة الحالية | الصفة |
    job title | title | position | designation | role | job | occupation | job position | job role`],
  ['dept', `
    القسم | الإدارة | اسم القسم | اسم الإدارة | الجهة | القطاع | الوحدة | الشعبة | الفرع |
    department | dept | division | section | unit | team | department name | business unit | branch | sector`],
  ['number', `
    الرقم الوظيفي | رقم الموظف | رقم الموظفة | رقم المنسوب | كود الموظف | الكود | رقم البطاقة الوظيفية | رقم الملف |
    employee number | employee no | employee id | employee code | emp no | emp id | emp number | emp code | staff number |
    staff no | staff id | staff code | personnel number | personnel no | payroll number | payroll no | badge |
    badge number | badge no | file no | file number | id | code | job number`],
  ['mobile', `
    الجوال | رقم الجوال | رقم التواصل | الموبايل | رقم الموبايل | المحمول | رقم المحمول | الهاتف المحمول | الهاتف الجوال |
    الهاتف النقال | النقال | الخلوي | رقم الخلوي | الواتساب | واتساب | رقم الواتساب |
    mobile | mobile number | mobile no | mobile phone | cell | cell phone | cellphone | cell number | whatsapp | whats app |
    gsm | mob | mob no`],
  ['phone', `
    الهاتف | رقم الهاتف | التلفون | تلفون | رقم التلفون | هاتف العمل | هاتف المكتب | هاتف ثابت | الثابت | رقم الاتصال |
    phone | phone number | phone no | telephone | tel | tel no | office phone | work phone | direct line | landline |
    contact number | contact no | business phone`],
  ['ext', 'التحويلة | رقم التحويلة | تحويلة | الرقم الداخلي | extension | ext | ext no | extension number'],
  ['email', `
    البريد الإلكتروني | البريد | الإيميل | ايميل | عنوان البريد الإلكتروني | بريد العمل |
    email | e mail | email address | mail | work email | business email | e mail address`],
  ['photo', `
    الصورة | صورة | الصورة الشخصية | صورة الموظف | اسم الصورة | ملف الصورة |
    photo | picture | image | photo file | photo name | picture name`],
  ['private', `
    رقم الهوية | الهوية | الهوية الوطنية | رقم الهوية الوطنية | السجل المدني | رقم السجل المدني | رقم السجل | الإقامة |
    رقم الإقامة | هوية مقيم | الرقم المدني | الرقم الوطني | الرقم القومي | رقم الجواز | جواز السفر | رقم جواز السفر |
    الحدود | رقم الحدود | الآيبان | رقم الآيبان | الحساب البنكي | رقم الحساب | اسم البنك | البنك | الراتب | الراتب الأساسي |
    إجمالي الراتب | البدلات | تاريخ الميلاد | الميلاد | العمر | الجنسية | الجنس | الديانة | الحالة الاجتماعية | فصيلة الدم |
    التأمين | رقم التأمين |
    national id | national id no | national id number | id number | id no | identity number | iqama | iqama no |
    iqama number | residence permit | civil id | emirates id | passport | passport no | passport number | iban |
    bank account | account number | bank | bank name | salary | basic salary | gross salary | total salary | allowance |
    birth date | date of birth | dob | birthday | age | nationality | gender | sex | religion | marital status |
    blood type | blood group | gosi | insurance`],
  ['skip', `
    م | ت | مسلسل | التسلسل | الرقم التسلسلي | الرقم | العدد | ملاحظات | الملاحظات | تاريخ التعيين | تاريخ المباشرة |
    تاريخ الالتحاق | تاريخ الانضمام | تاريخ انتهاء العقد | المدير المباشر | اسم المدير | اسم المدير المباشر | اسم الكفيل |
    اسم المستخدم | اسم الشركة | اسم المؤسسة | الشركة | المدينة | الموقع | مقر العمل | الحالة | حالة الموظف | الدرجة |
    المرتبة | العقد | نوع العقد | المؤهل |
    no | sn | s n | sr | sr no | serial | serial no | number | row | notes | remarks | comments | joining date | join date |
    hire date | hiring date | start date | end date | contract date | date | manager | line manager | direct manager |
    manager name | manager email | supervisor | supervisor name | reports to | company | company name | username |
    user name | login | password | location | city | office | country | address | status | grade | level | contract |
    contract type | qualification | emergency contact | emergency contact name | emergency phone | emergency number`],
]
const ARABIC_WORDS = words('عربي عربية بالعربي العربية ar arabic arb ع')
const ENGLISH_WORDS = words('إنجليزي إنجليزية بالإنجليزي الإنجليزية انكليزي انجليزى لاتيني en eng english latin')
/** "الرقم", "No.": a staff number, a phone number, or only 1, 2, 3. The cells decide. */
const ONLY_NUMBER = ['رقم', 'no', 'number', 'num', 'nr']
const HONORIFICS = /^(mr|mrs|ms|miss|dr|eng|prof|السيد|السيده|سيد|سيده|دكتور|مهندس|استاذ|استاذه|ا|د|م)$/

type Phrase = { use: Use; words: string[] }
const PHRASES: Phrase[] = HEADINGS.flatMap(([use, list]) => list.split('|').map(phrase => ({ use, words: words(phrase) })))

/** The words of a heading, without the article: "الاسم باللغة العربية" is اسم, لغه, عربيه. "Emp #" is "Emp no". */
function words(text: string): string[] {
  return fold(text.replace(/[#№]/g, ' no ')).split(' ').filter(Boolean).map(word => word.replace(/^(?:وال|بال|لل|ال)(?=..)/, ''))
}

/** The longest known phrase wins, then the first one: "Name as in passport" is a name, "رقم الهوية" is private. */
export function readHeading(heading: string): Use | undefined {
  const all = words(heading)
  if (!all.length || all.length > 9) return undefined
  let best: { use: Use; length: number; at: number } | undefined
  for (const { use, words: phrase } of PHRASES)
    for (let at = 0; at + phrase.length <= all.length; at++)
      if (phrase.every((word, i) => all[at + i] === word)
        && (!best || phrase.length > best.length || (phrase.length === best.length && at < best.at)))
        best = { use, length: phrase.length, at }
  if (!best) return undefined
  if (best.use !== 'name' && best.use !== 'title' && best.use !== 'dept') return best.use
  const arabic = all.some(word => ARABIC_WORDS.includes(word)), english = all.some(word => ENGLISH_WORDS.includes(word))
  return arabic === english ? best.use : arabic ? `${best.use}Ar` : `${best.use}En`
}

const ENOUGH = 200 // filled cells to see what a column holds

/** Finds the headings and says what every column is. The answer is plain data: a person can change any "use". */
export function readColumns(rows: string[][]): Reading {
  const { from, to } = findHeadings(rows), width = rows[0]?.length ?? 0
  const people = rows.slice(to).filter(row => row.some(cell => cell.trim()))
  const columns: Column[] = Array.from({ length: width }, (_, i) => {
    const heading = [...new Set(rows.slice(from, to).map(row => row[i]!.trim()).filter(Boolean))].join(' ')
    const use = readHeading(heading)
    const says = use && !words(heading).every(word => ONLY_NUMBER.includes(word))
    const examples = people.map(row => row[i]!.trim()).filter(Boolean).slice(0, ENOUGH)
    return { use: use ?? 'skip', heading, because: says ? 'heading' : 'nothing', examples }
  })
  for (const column of columns) correct(column)
  guess(columns)
  partsOfNames(columns)
  onlyOnce(columns)
  return { firstRow: to, columns: columns.map(column => ({ ...column, examples: column.examples.slice(0, 3) })) }
}

const isHeading = (row: string[]): boolean => {
  const known = row.filter(cell => readHeading(cell)).length, filled = row.filter(cell => cell.trim()).length
  const facts = row.some(cell => /@|\d{4}/.test(cell)) // an address or a long number: this row is a person already
  return !facts && known > 0 && known >= Math.min(2, filled) && known * 2 >= filled
}

const PERSON = /@|(\d[ -]?){7}/ // an address or a phone number

/**
 * Headings stand in one or two rows, often below the name of the company or the department, and these are known words too:
 * "شركة …", "إدارة الموارد البشرية". So the row with the most different headings counts, not the first one with a known word.
 * When people stand above it, it is no row of headings: nobody may be lost without a word. A second row says the same in
 * the other language. "قسم المبيعات" below "الاسم" says something else: it is the first department.
 */
function findHeadings(rows: string[][]): { from: number; to: number } {
  const known = rows.slice(0, 15).map(row => (isHeading(row) ? new Set(row.map(cell => cell.trim()).filter(readHeading)).size : 0))
  const most = Math.max(0, ...known), from = known.indexOf(most)
  if (!most || rows.slice(0, from).some(row => row.some(cell => PERSON.test(cell)))) return { from: 0, to: 0 }
  let to = from + 1
  const languages = (row: string[]) =>
    row.some(cell => words(cell).some(word => ARABIC_WORDS.includes(word) || ENGLISH_WORDS.includes(word)))
  while (to < rows.length
    && to < from + 3
    && ((isHeading(rows[to]!) && saysTheSame(rows[from]!, rows[to]!))
      || (languages(rows[to]!) && !rows[to]!.some(cell => /\d/.test(cell))))) {
    to++
  }
  return { from, to }
}

function saysTheSame(above: string[], below: string[]): boolean {
  const kind = (cell = '') => readHeading(cell)?.replace(/(Ar|En)$/, '')
  const pairs = below.map((cell, i) => [kind(above[i]), kind(cell)]).filter(([, use]) => use)
  return pairs.filter(([first, second]) => first === second).length * 2 >= pairs.length
}

/** A heading can be misleading: a "title" or «اللقب» of Mr and Mrs, or national ID numbers under "ID". */
function correct(column: Column): void {
  const { use, examples } = column
  const most = (test: (cell: string) => boolean) => examples.length > 0 && examples.filter(test).length > examples.length * 0.6
  if ((use === 'number' || use === 'skip') && most(isNationalId)) column.use = 'private'
  if ((use === 'title' || use === 'family') && most(cell => HONORIFICS.test(fold(cell)))) column.use = 'skip'
}
/** Saudi national ID and iqama numbers: ten digits, the first is 1 or 2, and the last one is a check digit (Luhn). */
export function isNationalId(text: string): boolean {
  if (!/^[12]\d{9}$/.test(text.trim())) return false
  const sum = [...text.trim()].reduce(
    (all, digit, i) => all + (i % 2 ? Number(digit) : Math.floor(Number(digit) / 5) + (Number(digit) * 2) % 10),
    0)
  return sum % 10 === 0
}

const JOB = new RegExp(
  'مدير|مهندس|محاسب|اخصائي|موظف|مشرف|رييس|منسق|مساعد|سكرتير|فني|محلل|مستشار|سائق|مندوب|'
  + 'manager|engineer|accountant|officer|specialist|assistant|director|coordinator|analyst|supervisor|developer|designer|'
  + 'consultant|secretary|technician|representative|lead|head of|chief')
const DEPARTMENT = new RegExp(
  'قسم|اداره|شوون|موارد|ماليه|مبيعات|تسويق|تقنيه|مشتريات|'
  + 'department|human resources|finance|sales|marketing|operations|procurement|^hr$|^it$')

/** Columns without a known heading: the cells speak for themselves. Nothing is taken twice. */
function guess(columns: Column[]): void {
  const taken = (use: Use) => columns.some(column => column.use === use || (column.use.startsWith(use) && /(Ar|En)$/.test(column.use)))
  for (const column of columns) {
    const { examples } = column
    if (column.because !== 'nothing' || !examples.length) continue
    const share = (test: (cell: string) => boolean) => examples.filter(test).length / examples.length
    const different = new Set(examples).size / examples.length, letters = share(cell => hasArabic(cell) || hasLatin(cell))
    const set = (use: Use) => {
      if (use === 'private' || !taken(use)) Object.assign(column, { use, because: 'content' })
    }

    if (share(isNationalId) > 0.6) set('private')
    else if (share(cell => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cell)) > 0.6) set('email')
    else if (share(cell => /\.(jpe?g|png|webp|heic)$/i.test(cell)) > 0.6) set('photo')
    else if (share(looksLikePhone) > 0.6) {
      set(share(cell => readPhone(cell).kind === 'landline') > 0.5 || taken('mobile') ? 'phone' : 'mobile')
    } else if (examples.every((cell, i) => cell === String(i + 1))) continue // 1, 2, 3: only the row number
    else if (share(cell => /^[a-z]{0,5}[-/ ]?\d{1,8}$/i.test(cell)) > 0.8 && different > 0.8) set('number')
    else if (letters < 0.8) continue
    else if (share(cell => JOB.test(fold(cell))) > 0.3) set('title')
    else if (share(cell => DEPARTMENT.test(fold(cell))) > 0.3) set('dept')
    else if (different > 0.8 && share(cell => cell.split(/\s+/).length > 1) > 0.5) {
      const arabic = share(wasArabic), english = share(cell => hasLatin(cell) && !isGarbled(cell))
      set(arabic > 0.8 && english < 0.2 ? 'nameAr' : english > 0.8 && arabic < 0.2 ? 'nameEn' : 'name')
    }
  }
  // A list of single names, one per line, is still a list.
  if (columns.length === 1 && columns[0]!.because === 'nothing') Object.assign(columns[0]!, { use: 'name', because: 'content' })
}

const isPart = ({ use }: Column): boolean => NAME_PARTS.includes(use as NamePart)
const inArabic = ({ examples }: Column): boolean => examples.filter(wasArabic).length * 2 > examples.length

/**
 * "Name" beside "Surname" holds only the first name, and beside "First name" only the family name, so it becomes that part.
 * Beside a whole name the parts say nothing new.
 */
function partsOfNames(columns: Column[]): void {
  for (const column of columns.filter(({ use }) => use.startsWith('name'))) {
    const parts = columns.filter(part => isPart(part) && inArabic(part) === inArabic(column)).map(({ use }) => use)
    const single = column.examples.filter(cell => !splitName(cell).rest).length * 2 > column.examples.length
    if (single && parts.length) column.use = (['first', 'family'] as const).find(part => !parts.includes(part)) ?? 'skip'
  }
  const has = (start: string) => columns.some(({ use }) => use.startsWith(start))
  if (has('name') && !has('first')) for (const column of columns.filter(isPart)) column.use = 'skip'
}

/** Two columns "Mobile": the first one counts. Names, titles and departments may stand in two columns, one per language. */
function onlyOnce(columns: Column[]): void {
  const seen = new Set<string>()
  for (const column of columns) {
    const { use } = column
    if (use === 'skip' || use === 'private') continue
    const both = ['name', 'title', 'dept', ...NAME_PARTS].includes(use), key = both ? use + (inArabic(column) ? 'Ar' : 'En') : use
    if (seen.has(key)) column.use = 'skip'
    seen.add(key)
  }
}
