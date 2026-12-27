// What the tool opens with, so that everything can be tried before a list is at hand: two people and their office. All of it is invented,
// also the numbers, because after +966 a real number never begins with 0. The mark on the people says that they are no colleagues of
// anybody, and one press takes them away.
import { loadPicture, loadLogo, type Pictures } from './browser.ts'
import type { Office, Person } from './person.ts'
import { portrait, type Portrait } from './portrait.ts'

export const SAMPLE_OFFICE: Office = {
  officeAr: 'غيمة للمظلات', officeEn: 'Ghaima Shades', addressAr: 'شارع المثال 12، الرياض', addressEn: '12 Sample Street, Riyadh',
  web: 'example.com', officePhone: '+966 00 123 4500', logo: 'logo', home: 'SA',
}
/** An awning. Its blue is the colour of the office. */
const SAMPLE_LOGO = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 64 40">'
  + '<path d="M8 4H56L62 24C62 28 59 30.5 56 30.5S50 28 50 24C50 28 47 30.5 44 30.5S38 28 38 24C38 28 35 30.5 32 30.5'
  + 'S26 28 26 24C26 28 23 30.5 20 30.5S14 28 14 24C14 28 11 30.5 8 30.5S2 28 2 24Z" fill="#1c50a8"/></svg>'

/** Ziad has a mistake that every list has: a digit is missing in his mobile number. As the general manager he signs the certificates. */
export const SAMPLE_PEOPLE: Person[] = [
  {
    id: 'p1', nameAr: 'هدى الوراق', nameEn: 'Huda Al-Warraq', titleAr: 'مديرة العمليات', titleEn: 'Operations Manager', number: '0101',
    mobile: '+966 00 123 4518', email: 'huda@example.com', photo: 'huda.jpg', sample: true,
  },
  {
    id: 'p2', nameAr: 'زياد الفران', nameEn: 'Ziad Al-Farran', titleAr: 'المدير العام', titleEn: 'General Manager', number: '0102',
    mobile: '+966 00 123 452', email: 'ziad@example.com', photo: 'ziad.jpg', sample: true,
  },
]
/** Who is on the desk at first. */
export const SAMPLE_FIRST = 'p1'
const PORTRAITS: Record<string, Portrait> = {
  'huda.jpg': { kind: 'hijab', skin: 1, cloth: '#3f7d8c', wear: '#1d2a38' },
  'ziad.jpg': { kind: 'ghutra', skin: 3, wear: '#ffffff', red: true, stache: true },
}

/** The pictures of the sample, drawn when they are needed: the logo, and a portrait without a face for each person. */
export async function samplePictures(): Promise<Pictures> {
  const drawing = (svg: string) => new Blob([svg], { type: 'image/svg+xml' })
  const portraits = Object.entries(PORTRAITS).map(async ([name, drawn]) => [name, await loadPicture(drawing(portrait(drawn)))] as const)
  return new Map([['logo', await loadLogo(drawing(SAMPLE_LOGO))], ...await Promise.all(portraits)])
}
