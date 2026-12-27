// The type of the project in one table. A size in a look is always the English size. Arabic takes its own from here,
// so that both look equally big. The numbers were set by eye with the real fonts and then measured.
import type { Letters } from './design.ts'

/** The font families stand here and nowhere else. For another set change these lines and check the numbers in FACES. */
const NAMES = 'Alyamama, Tahoma, Arial, sans-serif'
const TEXT = 'Readex Pro, Tahoma, Arial, sans-serif'
const HAND = 'Aref Ruqaa, Tahoma, Arial, sans-serif'
const KUFI = 'Reem Kufi, Alyamama, Tahoma, Arial, sans-serif' // it has no ş and no ğ
const MAIL = 'Tahoma,Arial,sans-serif' // what every computer has: a mail brings no fonts along, and Gmail counts its letters

/**
 * scale: Arabic size for an English size of 1. lead: line step for a size of 1.
 * centre: middle of the ink above the baseline, for text in the middle of a surface.
 * climbs: words of this face climb far above their baseline, so they are placed by their real ink.
 * gap: what stands between two words. Left out: one space.
 */
export type Cut = { family: string; weight: number; scale: number; lead: number; centre: number; climbs?: boolean; gap?: string }
export type Face = 'text' | 'strong' | 'name' | 'big' | 'poster' | Letters | 'mail' | 'mailStrong'
type Pair = { ar: Cut; en: Cut }

type Place = [lead: number, centre: number]
const pair = (family: string, weight: number, scale: number, ar: Place, en: Place, more: Pick<Cut, 'gap'> = {}): Pair => ({
  ar: { family, weight, scale, lead: ar[0], centre: ar[1], ...more },
  en: { family, weight, scale: 1, lead: en[0], centre: en[1], ...more },
})

export const FACES: Record<Face, Pair> = {
  text: pair(TEXT, 400, 1.08, [1.6, 0.27], [1.4, 0.32]),
  strong: pair(TEXT, 600, 1.08, [1.6, 0.27], [1.35, 0.33]),
  name: pair(NAMES, 700, 1.14, [1.38, 0.24], [1.14, 0.3]),
  big: pair(NAMES, 800, 1.14, [1.34, 0.25], [1.08, 0.3]),
  poster: pair(NAMES, 900, 1.14, [1.2, 0.26], [0.98, 0.3]),
  // These two are never written in a look: whoever chooses other letters puts them in the place of poster.
  hand: {
    ar: { family: HAND, weight: 700, scale: 1.26, lead: 1.2, centre: 0.33, climbs: true },
    en: { family: NAMES, weight: 900, scale: 1, lead: 0.98, centre: 0.3 },
  },
  // Its space is 0.13 em wide, half as wide as in the other fonts, and «شكر وتقدير» would read like one word
  kufi: pair(KUFI, 700, 1.06, [1.24, 0.26], [1, 0.34], { gap: '  ' }),
  mail: pair(MAIL, 400, 1.16, [1.55, 0.27], [1.45, 0.33]),
  mailStrong: pair(MAIL, 700, 1.16, [1.4, 0.28], [1.3, 0.33]),
}

/** Every font file that pictures and cards need: a family and a weight. A mail uses the fonts of the computer. letters: the chosen ones. */
export const cutsOf = (letters?: Letters): Cut[] => {
  const cuts = (Object.keys(FACES) as Face[])
    .filter(face => !face.startsWith('mail') && (face === letters || !(face === 'hand' || face === 'kufi')))
    .flatMap(face => [FACES[face].ar, FACES[face].en])
  return cuts.filter((cut, i) => cuts.findIndex(({ family, weight }) => family === cut.family && weight === cut.weight) === i)
}
