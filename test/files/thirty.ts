// The office that most tests work with: Ghaima Shades, thirty invented people with the six mistakes that every list has. It offers the same
// as src/lib/sample.ts, and the stage puts it in the place of that file, see test/browser/stage.mjs. The page itself begins with two people.
// All of it is invented, also the numbers, because after +966 a real number never begins with 0.
import { loadPicture, loadLogo, pngFrom, type Pictures } from '../../src/lib/browser.ts'
import type { Office, Person } from '../../src/lib/person.ts'
import { portrait, type Portrait } from '../../src/lib/portrait.ts'
import { bare } from '../../src/lib/text.ts'

export const SAMPLE_OFFICE: Office = {
  officeAr: 'غيمة للمظلات', officeEn: 'Ghaima Shades', addressAr: 'شارع المثال 12، الرياض', addressEn: '12 Sample Street, Riyadh',
  web: 'example.com', officePhone: '+966 00 123 4500', logo: 'logo', home: 'SA',
}
/** An awning. Its blue is the colour of the office. */
const SAMPLE_LOGO = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 64 40">'
  + '<path d="M8 4H56L62 24C62 28 59 30.5 56 30.5S50 28 50 24C50 28 47 30.5 44 30.5S38 28 38 24C38 28 35 30.5 32 30.5'
  + 'S26 28 26 24C26 28 23 30.5 20 30.5S14 28 14 24C14 28 11 30.5 8 30.5S2 28 2 24Z" fill="#1c50a8"/></svg>'

type Skin = Portrait['skin']
const hijab = (skin: Skin, cloth: string, wear: string, more: Partial<Portrait> = {}): Portrait => ({
  kind: 'hijab',
  skin, cloth, wear,
  ...more,
})
const ghutra = (skin: Skin, more: Partial<Portrait> = {}): Portrait => ({ kind: 'ghutra', skin, wear: '#ffffff', ...more })
const short = (skin: Skin, wear: string, more: Partial<Portrait> = {}): Portrait => ({ kind: 'short', skin, wear, ...more })
const BLACK = '#1a1310', TINY = '0125' // this one comes from an old staff list: 118 by 148 dots

/**
 * Six mistakes that every list has: 0107 has no photo, 0109 no Arabic name, a digit is missing in the mobile number of 0112,
 * two people have the number 0118, the photo of 0125 is tiny, and the name of 0129 is too long for the card.
 */
const ROWS: [number: string, nameEn: string, nameAr: string, titleEn: string, titleAr: string, mobile: string, drawn?: Portrait][] = [
  ['0101', 'Waleed Al-Saffar', 'وليد الصفار', 'General Manager', 'المدير العام', '4501', ghutra(2, { beard: 2 })],
  ['0102', 'Huda Al-Warraq', 'هدى الوراق', 'Operations Manager', 'مديرة العمليات', '4518', hijab(1, '#3f7d8c', '#1d2a38')],
  ['0103', 'Majed Al-Khayyat', 'ماجد الخياط', 'Sales Manager', 'مدير المبيعات', '4522', ghutra(3, { red: true, stache: true })],
  ['0104', 'Reem Al-Sarhan', 'ريم السرحان', 'HR Officer', 'أخصائية الموارد البشرية', '4530', hijab(2, '#e2d1b8', '#23262e')],
  ['0105', 'Adeel Rafiq', 'عديل رفيق', 'Senior Accountant', 'محاسب أول', '4536', short(3, '#2f4560', { tie: '#9a3a34', beard: 1 })],
  ['0106', 'Maha Al-Nahhas', 'مها النحاس', 'Accountant', 'محاسبة', '4541', hijab(1, '#c27a84', '#2b2f3b')],
  ['0107', 'Rowena Dizon', 'روينا ديزون', 'Office Coordinator', 'منسقة المكتب', '4544'],
  ['0108', 'Yousef Al-Attar', 'يوسف العطار', 'Sales Engineer', 'مهندس مبيعات', '4549',
    short(1, '#4a5768', { hair: '#4a3222', glasses: true })],
  ['0109', 'Shafiq Mondal', '', 'Fabric Cutter', '', '4553', short(4, '#5a6675', { stache: true, hair: BLACK })],
  ['0110', 'Lama Al-Dabbagh', 'لمى الدباغ', 'Shade Designer', 'مصممة مظلات', '4557', hijab(3, '#2c3038', '#17191f', { glasses: true })],
  ['0111', 'Jaison Varkey', 'جيسون فاركي', 'Site Surveyor', 'مسّاح مواقع', '4562',
    { kind: 'curls', skin: 4, wear: '#4b5a4e', shirt: '#dfe9f2', hair: BLACK }],
  ['0112', 'Khalid Al-Haddad', 'خالد الحداد', 'Workshop Supervisor', 'مشرف الورشة', '456', ghutra(3, { stache: true })],
  ['0113', 'Nada Al-Kahhal', 'ندى الكحال', 'Customer Care', 'خدمة العملاء', '4570', hijab(2, '#93a883', '#2c3330')],
  ['0114', 'Salman Al-Qattan', 'سلمان القطان', 'Installation Supervisor', 'مشرف التركيب', '4573',
    ghutra(4, { red: true, beard: 2, hair: BLACK })],
  ['0115', 'Hamdi Al-Labban', 'حمدي اللبان', 'Welder', 'لحّام', '4576',
    { kind: 'bald', skin: 2, wear: '#6a4f3e', beard: 2, hair: '#5a5550' }],
  ['0116', 'Dana Al-Sabbagh', 'دانة الصباغ', 'Marketing Officer', 'أخصائية التسويق', '4579', hijab(1, '#7a6799', '#262a36')],
  ['0117', 'Nadir Baksh', 'نادر بخش', 'Rigger', 'فني تركيب', '4581', short(3, '#3d5a5c', { beard: 2, hair: BLACK })],
  ['0118', 'Fahad Al-Sammak', 'فهد السماك', 'Driver', 'سائق', '4584', ghutra(2, { stache: true })],
  ['0118', 'Bader Al-Tahhan', 'بدر الطحان', 'Warehouse Keeper', 'أمين المستودع', '4586', ghutra(4, { beard: 1, hair: BLACK })],
  ['0120', 'Grace Wambui', 'غريس وامبوي', 'Receptionist', 'موظفة استقبال', '4588',
    { kind: 'bun', skin: 5, wear: '#8a4b3a', shirt: '#f7e7c8', hair: '#120c0a' }],
  ['0121', 'Sultan Al-Dallal', 'سلطان الدلال', 'Purchasing Officer', 'مسؤول المشتريات', '4590', ghutra(2, { red: true, beard: 1 })],
  ['0122', 'Rashid Kutty', 'رشيد كوتي', 'Machine Operator', 'مشغّل ماكينات', '4591', short(4, '#5a4a3e', { beard: 1, hair: BLACK })],
  ['0123', 'Abeer Al-Najjar', 'عبير النجار', 'Contracts Officer', 'مسؤولة العقود', '4592',
    hijab(1, '#b98a5e', '#33272a', { glasses: true })],
  ['0124', 'Ziad Al-Farran', 'زياد الفران', 'Project Engineer', 'مهندس مشاريع', '4593',
    short(2, '#2f4560', { shirt: '#e7eef6', beard: 2, hair: '#3a2a20' })],
  [TINY, 'Ramesh Thapa', 'راميش ثابا', 'Rigger', 'فني تركيب', '4594', short(3, '#75604a', { shirt: '#f1e9dc', hair: BLACK })],
  ['0126', 'Ali Al-Saqqa', 'علي السقا', 'Safety Officer', 'مسؤول السلامة', '4595', ghutra(3, { red: true, beard: 1, glasses: true })],
  ['0127', 'Noura Al-Hayek', 'نورة الحايك', 'Payroll Accountant', 'محاسبة رواتب', '4596', hijab(2, '#5d7a94', '#20303c')],
  ['0128', 'Tomas Reyes', 'توماس رييس', 'Painter', 'دهّان', '4597',
    { kind: 'curls', skin: 2, wear: '#8a6a45', shirt: '#eef2ea', hair: '#2a1e19', stache: true }],
  ['0129', 'Eng. Abdulrahman bin Abdulaziz bin Abdulmohsen Al-Sharabati', 'المهندس عبدالرحمن بن عبدالعزيز بن عبدالمحسن الشرباتي',
    'Assistant Manager for Installation and After-Sales Maintenance', 'مساعد مدير التركيب وصيانة ما بعد البيع', '4598',
    ghutra(1, { beard: 1 })],
  ['0130', 'Mona Bakri', 'منى بكري', 'Archive Officer', 'مسؤولة الأرشيف', '4599', hijab(4, '#cfa552', '#2b2f3b')],
]
const photoOf = ([number, nameEn, , , , , drawn]: typeof ROWS[number]) => (drawn ? `${number} ${nameEn}.jpg` : '')

export const SAMPLE_PEOPLE: Person[] = ROWS.map((row, i) => {
  const [number, nameEn, nameAr, titleEn, titleAr, mobile] = row, photo = photoOf(row)
  return {
    id: `p${i + 1}`,
    ...(nameAr && { nameAr }),
    nameEn,
    ...(titleAr && { titleAr }),
    titleEn, number,
    mobile: `+966 00 123 ${mobile}`,
    email: `${bare(nameEn).split(' ')[0]!.toLowerCase()}@example.com`,
    ...(photo && { photo }),
    sample: true,
  }
})

/** Huda is on the desk at first. */
export const SAMPLE_FIRST = 'p2'

/** The pictures of the sample, drawn when they are needed: the logo, and a portrait without a face for each person. */
export async function samplePictures(): Promise<Pictures> {
  const drawing = (svg: string) => new Blob([svg], { type: 'image/svg+xml' })
  const portraits = await Promise.all(ROWS.filter(photoOf).map(async row => {
    const large = await loadPicture(drawing(portrait(row[6]!)))
    return [photoOf(row), row[0] === TINY ? await loadPicture(await pngFrom({ ...large, w: 118, h: 148 })) : large] as const
  }))
  return new Map([['logo', await loadLogo(drawing(SAMPLE_LOGO))], ...portraits])
}
