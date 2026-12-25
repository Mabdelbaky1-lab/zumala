// Four greetings, each as a square picture (1080 x 1080) and as an upright one (1080 x 1920). The words and the picture change with the day.
import type { Colour } from './colour.ts'
import type { Layer, Look, Part } from './design.ts'
import { art, band, logo, photo, shape, text } from './parts.ts'

const middle = { stand: 'middle', oneLine: true, min: 0.36 } as const // an office writes its own words, and they may be a whole sentence
const onScene = { ...middle, align: 'center', sky: 'scene' } as const, onPicture = { ...onScene, sky: 'picture' } as const
const large = { stand: 'middle', min: 0.24 } as const // as many lines as it takes
/** In an upright picture the phone covers about 250 px at the top and as much at the bottom, so the sender stands higher. */
const FOOT = { square: 870, upright: 1480 }

const page = (h: number) => ({ kind: 'greeting', part: (h > 1080 ? 'upright' : 'square') as Part, w: 1080, h }) as const

const off = { radius: 8, hidden: true }
/** Who sends it: the name at the side where its language begins, the office opposite or in the middle.
 *  Without a logo the name of the office takes its place. The photo is off until somebody wants it. */
const sender = (y: number): Layer[] => [ // a long job title may take three lines where no name of the office stands below it
  ...['!photo', 'photo'].flatMap((pic): Layer[] => { const by = pic === 'photo' ? 128 : 0, right = 1016 - by, wide = by ? 538 : 606; return [ // wide: up to the name of the office at the other side
    ...(by ? [photo('!en photo', [912, y + 38, 104, 130], off), photo('en photo', [64, y + 38, 104, 130], off)] : []),
    ...['logo', '!logo'].flatMap((mark): Layer[] => { const when = `both ${mark} ${pic}`, w = mark === 'logo' ? (by ? 300 : 366) : by ? 400 : 460, h = mark === 'logo' ? 76 : 36, name = { min: 0.5, oneLine: 0.5 }; return [ // without a logo in the middle there is more room at both sides
      text('nameAr', when, [right - w, y + 42, w, 48], ['$nameAr'], 'name', 39, 'onDeep', name), text('titleAr', when, [right - w, y + 102, w, h], ['$titleAr'], 'text', 24, 'softDeep'),
      text('nameEn', when, [64, y + 42, w, 48], ['$nameEn'], 'name', 39, 'onDeep', name), text('titleEn', when, [64, y + 102, w, h], ['$titleEn'], 'text', 24, 'softDeep'),
      ...(mark === 'logo' ? [] : [text('officeAr', when, [right - w, y + 140, w, 34], ['$officeAr'], 'strong', 22, 'onDeep'), text('officeEn', when, [64, y + 140, w, 34], ['$officeEn'], 'strong', 21, 'onDeep')])] }),
    logo(`both logo ${pic}`, [by ? 398 : 465, y + 44, 150, 112], 'center', 'onDeep'),
    text('nameAr', `ar ${pic}`, [right - wide, y + 42, wide, 62], ['$nameAr'], 'name', 50, 'onDeep'), text('titleAr', `ar ${pic}`, [right - wide, y + 118, wide, 44], ['$titleAr'], 'text', 29, 'softDeep'),
    text('nameEn', `en ${pic}`, [64 + by, y + 42, wide, 62], ['$nameEn'], 'name', 50, 'onDeep'), text('titleEn', `en ${pic}`, [64 + by, y + 118, wide, 44], ['$titleEn'], 'text', 29, 'softDeep')] }),
  logo('ar logo', [64, y + 40, 210, 118], 'end', 'onDeep'), logo('en logo', [806, y + 40, 210, 118], 'end', 'onDeep'),
  text('officeAr', 'ar !logo', [64, y + 50, 270, 104], ['$officeAr'], 'name', 32, 'onDeep', { align: 'end' }), text('officeEn', 'en !logo', [746, y + 50, 270, 104], ['$officeEn'], 'name', 32, 'onDeep', { align: 'end' }),
]
/** An upright picture ends with the sender's name once more, woven and quiet, in the part that a phone may cover. */
const foot = (h: number, colors: Colour[]): Layer[] => (h > 1080 ? band('', [0, 1786, 1080, 78], { sides: 0, colors }) : [])
/** The same lines on another ground. On a light one the logo keeps its own colours. */
const on = (ink: 'ink' | 'onBrand', soft: 'soft' | 'softBrand', layers: Layer[]): Layer[] => layers.map(l =>
  l.kind === 'text' ? { ...l, color: l.color === 'onDeep' ? ink : soft } : l.kind === 'picture' && l.from === 'logo' ? { ...l, ink: ink === 'ink' ? undefined : ink } : l) as Layer[]

/** Cloth: the sender's own band is the picture, woven between two rows of the day's sign. The light one: a logo keeps its colours. */
const cloth = (h: number, wide: number, floor: number, k: number): Look => { const f = (floor - wide) / 400, y = (n: number) => wide + n * f; return { id: 'cloth', ...page(h), layers: [
  shape('ground', '', [0, 0, 1080, h], 'cream'),
  ...band('', [0, 0, 1080, wide], {}, 'cloth'),
  text('greetingAr', 'both', [64, y(48), 952, 214 * f], ['$greetingAr'], 'poster', 112 * k, 'ink', middle),
  text('greetingEn', 'both', [64, y(257), 952, 84 * f], ['$greetingEn'], 'big', 62 * k, 'brandText', middle),
  text('greetingAr', 'ar', [64, y(32), 952, 244 * f], ['$greetingAr'], 'poster', 134 * k, 'ink', middle),
  text('wishAr', 'ar', [64, y(280), 952, 48 * f], ['$wishAr'], 'text', 29 * k, 'soft', middle),
  text('greetingEn', 'en', [64, y(69), 952, 170 * f], ['$greetingEn'], 'poster', 116 * k, 'ink', middle),
  text('wishEn', 'en', [64, y(268), 952, 48 * f], ['$wishEn'], 'text', 30 * k, 'soft', middle),
  shape('rule', '', [64, floor, 952, 2], 'line'),
  ...on('ink', 'soft', sender(floor - 2)),
] } }

/** Drawing: one warm drawing for each day. The words stand where it leaves them room, so they are placed from there. */
const drawing = (h: number, floor: number): Look => ({ id: 'picture', ...page(h), layers: [
  art('picture', 'picture', '', [0, 0, 1080, h]),
  text('greetingAr', 'both', [70, 0, 940, 172], ['$greetingAr'], 'poster', 118, 'onSky', onPicture),
  text('greetingEn', 'both', [80, 176, 920, 66], ['$greetingEn'], 'big', 50, 'softSky', onPicture),
  text('greetingAr', 'ar', [70, 0, 940, 180], ['$greetingAr'], 'poster', 130, 'onSky', onPicture),
  text('wishAr', 'ar', [90, 188, 900, 54], ['$wishAr'], 'text', 28, 'softSky', onPicture),
  text('greetingEn', 'en', [70, 6, 940, 166], ['$greetingEn'], 'poster', 112, 'onSky', onPicture),
  text('wishEn', 'en', [90, 186, 900, 54], ['$wishEn'], 'text', 30, 'softSky', onPicture),
  ...sender(floor),
  ...foot(h, ['deep', 'edge', 'spark']),
] })

/** Scene: one wide picture for each day, the words in its sky, the sender on the ground. */
const scene = (h: number, sky: number, floor: number): Look => ({ id: 'scene', ...page(h), dayColours: true, layers: [
  art('scene', 'scene', '', [0, 0, 1080, h]),
  text('greetingAr', 'both', [80, sky - 25, 920, 194], ['$greetingAr'], 'poster', 118, 'onSky', onScene),
  text('greetingEn', 'both', [80, sky + 172, 920, 78], ['$greetingEn'], 'big', 60, 'onSky', onScene),
  text('wishAr', 'both', [120, sky + 256, 840, 44], ['$wishAr'], 'text', 26, 'softSky', onScene),
  text('greetingAr', 'ar', [70, sky - 10, 940, 222], ['$greetingAr'], 'poster', 136, 'onSky', onScene),
  text('wishAr', 'ar', [110, sky + 200, 860, 100], ['$wishAr'], 'text', 30, 'softSky', onScene),
  text('greetingEn', 'en', [70, sky + 10, 940, 170], ['$greetingEn'], 'poster', 124, 'onSky', onScene),
  text('wishEn', 'en', [150, sky + 190, 780, 96], ['$wishEn'], 'text', 32, 'softSky', onScene),
  ...sender(floor),
  ...foot(h, ['deep', 'edge', 'spark']),
] })

/** Words: nothing but the greeting, as large as it goes, and one small sign of the day. */
const words = (h: number, top: number, room: number, floor: number): Look => ({ id: 'words', ...page(h), layers: [
  shape('ground', '', [0, 0, 1080, h], 'brand'),
  art('sign', 'sign', '!en', [64, top, 150, 150], '', { colors: ['spark', 'brand'] }), art('sign', 'sign', 'en', [866, top, 150, 150], '', { colors: ['spark', 'brand'] }),
  text('greetingAr', 'both', [58, top + 150, 964, room * 0.62], ['$greetingAr'], 'poster', 250, 'onBrand', large),
  text('greetingEn', 'both', [64, top + 150 + room * 0.63, 952, room * 0.28], ['$greetingEn'], 'poster', 118, 'onBrand', large),
  text('greetingAr', 'ar', [58, top + 176, 964, room * 0.82], ['$greetingAr'], 'poster', 286, 'onBrand', large),
  text('greetingEn', 'en', [64, top + 164, 952, room * 0.84], ['$greetingEn'], 'poster', 250, 'onBrand', large),
  ...on('onBrand', 'softBrand', sender(floor)), ...foot(h, ['brand', 'brandLine', 'spark']),
] })

export const GREETINGS = {
  cloth: { square: cloth(1080, 470, FOOT.square, 1), upright: cloth(1920, 940, FOOT.upright, 1.2) },
  picture: { square: drawing(1080, FOOT.square), upright: drawing(1920, FOOT.upright) },
  scene: { square: scene(1080, 402, FOOT.square), upright: scene(1920, 800, FOOT.upright) },
  words: { square: words(1080, 72, 640, FOOT.square), upright: words(1920, 260, 1040, FOOT.upright) },
}
