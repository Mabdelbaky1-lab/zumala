// The codes on the backs of the cards, read from the finished picture: once square by square, and once by the reader of the browser.
import { pngOf } from '../../src/lib/browser.ts'
import { contactCard } from '../../src/lib/contact.ts'
import type { QrCode } from '../../src/lib/design.ts'
import { cardsZip, detailsFor, pagesOf, printPdf, type Job } from '../../src/lib/handover.ts'
import { sizesOf } from '../../src/lib/package.ts'
import type { CodeItem, Page } from '../../src/lib/page.ts'
import type { Person } from '../../src/lib/person.ts'
import { pixelsOf } from '../../src/lib/png.ts'
import { designsOf, START, type Settings } from '../../src/lib/settings.ts'
import { crc32 } from '../../src/lib/zip.ts'
import { readCode } from '../lib/read-code.ts'
import { LONG } from './cases.ts'
import { DAY, everyCard, here, jobFor, OFFICE, person, titleOf } from './office.ts'
import { base64 } from './witness.ts'

const DPI = 300 // what a usual print shop makes of it
declare const BarcodeDetector: { new (how: { formats: string[] }): { detect(from: ImageBitmap): Promise<{ rawValue: string }[]> } }
/** Chrome asks the computer to read a code. macOS can do it, and Linux cannot. */
export const canRead = (): boolean => 'BarcodeDetector' in window

const backs = () => everyCard().filter(({ part, code }) => part === 'back' && code)
export const codeBacks = (): string[] => backs().map(titleOf)

type Damage = 'none' | 'row' | 'corner'
/** What two readers find on this back for everybody. */
export async function readBacks(index: number, damage: Damage = 'none') {
  const design = backs()[index]!, wanted = `https://${OFFICE.web}`
  const people = design.code === 'web' ? here.people.slice(0, 1) : [...here.people, LONG]
  return Promise.all(people.map(async person => {
    const { page } = pagesOf(person, { designs: [design], office: OFFICE, kit: here.kit })[0]!
    const code = page.items.find(item => item.kind === 'code')!, who = detailsFor(person, design, OFFICE)
    const seen = await lookAt(page, code, damage)
    return {
      person: person.nameEn!, step: code.step, ...seen,
      wanted: design.code === 'web' ? wanted : contactCard(who, design.version === 'ar' ? 'ar' : 'en', OFFICE.web),
    }
  }))
}

async function lookAt(page: Page, { box, cells, step }: CodeItem, damage: Damage): Promise<{ squares?: string; browser?: string }> {
  const file = new Blob([await pngOf(page, here.pictures, { dpi: DPI, bleed: 0 }) as BlobPart]), picture = await createImageBitmap(file)
  const canvas = new OffscreenCanvas(picture.width, picture.height), pen = canvas.getContext('2d', { willReadFrequently: true })!
  const dots = DPI / 25.4, x = (box.x + 4 * step) * dots, y = (box.y + 4 * step) * dots, one = step * dots, middle = cells.length >> 1
  pen.drawImage(picture, 0, 0)
  if (damage === 'row') pen.fillRect(x, y + middle * one, cells.length * one, one)
  if (damage === 'corner') pen.fillRect(x + middle * one, y + middle * one, (cells.length - middle) * one, (cells.length - middle) * one)
  const { data } = pen.getImageData(0, 0, canvas.width, canvas.height)
  const isDark = (r: number, c: number) => data[4 * (Math.floor(y + (r + 0.5) * one) * canvas.width + Math.floor(x + (c + 0.5) * one))]! < 128
  const squares = readCode(cells.map((row, r) => row.map((_, c) => isDark(r, c))))
  const found = canRead() ? await new BarcodeDetector({ formats: ['qr_code'] }).detect(await createImageBitmap(canvas)) : []
  return { squares, browser: found[0]?.rawValue }
}

/**
 * The print file of the whole office with this code, and what belongs into it: for each person a number for the front, and the contact.
 * Without photos, because a browser does not draw the same photo twice in exactly the same way.
 */
export async function printFile(code?: QrCode) {
  const people = here.people.map(({ photo: _photo, ...person }) => person), job = cardsFor(people, code)
  const fronts: number[] = []
  for (const person of people) {
    const front = pagesOf(person, job).find(({ design }) => design.part === 'front')!
    fronts.push(crc32(pixelsOf(await pngOf(front.page, job.pictures, { dpi: 600, bleed: 3 }))!.packed))
  }
  const file = await printPdf(job), backs = people.map(person => pagesOf(person, job).find(({ design }) => design.part === 'back')!.page)
  return {
    file: await base64(file), size: file.size, said: (await sizesOf(job, { cards: {} })).cards!, fronts,
    contacts: people.map(person => contactCard(detailsFor(person, { kind: 'card' }, OFFICE), 'en', OFFICE.web)),
    codes: backs.map(({ items, bleed }) => {
      const code = items.find(item => item.kind === 'code')
      return code && { x: code.box.x + bleed, y: code.box.y + bleed, step: code.step, across: code.cells.length }
    }),
  }
}
function cardsFor(people: Person[], code?: QrCode): Job {
  const settings: Settings = { ...START, card: { look: 'weave', ...(code && { code }) } }
  return jobFor(people, designsOf(settings, OFFICE, people, DAY).filter(({ kind }) => kind === 'card'))
}

/** "Save all cards", for two people with the same name and number. */
export const savedCards = async (code?: QrCode): Promise<string> =>
  base64(await cardsZip(cardsFor([person('p2'), { ...person('p2'), id: 'again' }], code)))
