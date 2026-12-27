// Four greetings, each as a square picture (1080 x 1080), one for a chat (1080 x 1350) and an upright one (1080 x 1920). The words and
// the picture change with the day.
import type { Colour } from './colour.ts'
import type { Layer, Look } from './design.ts'
import { shapeOf } from './page.ts'
import { art, band, logo, mirrored, photo, shape, text } from './parts.ts'

const middle = { stand: 'middle', oneLine: true, min: 0.36 } as const // an office writes its own words, and they may be a whole sentence
const onScene = { ...middle, align: 'center', sky: 'scene' } as const, onPicture = { ...onScene, sky: 'picture' } as const
const large = { stand: 'middle', min: 0.24 } as const // as many lines as it takes
const named = { stand: 'middle', oneLine: true } as const // a long name takes two lines before its letters get small
/** In an upright picture the phone covers about 250 px at the top and as much at the bottom, so the sender stands higher. */
const FOOT = { square: 870, chat: 1124, upright: 1480 }

const page = (h: number) => ({ kind: 'greeting', part: shapeOf({ w: 1080, h }), w: 1080, h }) as const
const isUpright = (h: number): boolean => page(h).part === 'upright'

/**
 * Who sends it: the name at the side where its language begins, the office opposite or in the middle. Without a logo the name of
 * the office takes its place. The photo is off until somebody wants it.
 */
const sender = (h: number, floor: number): Layer[] => {
  // A job title may take two lines, and in an upright picture it has to end above the phone's own buttons
  const y = isUpright(h) ? floor - 11 : floor, across = mirrored(1080), off = { radius: 8, hidden: true }
  return [
    photo('!en photo', [912, y + 38, 104, 130], off), photo('en photo', [64, y + 38, 104, 130], off),
    // both languages, the logo between them
    ...bothNames('logo !photo', 1016, 366, y + 29, 79, 67), logo('both logo !photo', [465, y + 44, 150, 112], 'center', 'onDeep'),
    // So narrow that a job title may need three lines
    ...bothNames('logo photo', 888, 300, y + 18, 83, 77), logo('both logo photo', [398, y + 44, 150, 112], 'center', 'onDeep'),
    // without a logo there is more room for them, and each stands above its name of the office
    ...bothNames('!logo !photo', 1016, 460, y + 29, 79, 36), ...bothOffices('!logo !photo', 1016, 460, y + 144),
    ...bothNames('!logo photo', 888, 400, y + 29, 79, 36), ...bothOffices('!logo photo', 888, 400, y + 144),
    // one language, the office at the other side
    ...across('name', '!photo', [410, y + 36, 606, 84], 'name', 'name', 50, 'onDeep', named),
    ...across('title', '!photo', [410, y + 118, 606, 52], 'title', 'text', 29, 'softDeep'),
    ...across('name', 'photo', [350, y + 36, 538, 84], 'name', 'name', 50, 'onDeep', named),
    ...across('title', 'photo', [350, y + 118, 538, 52], 'title', 'text', 29, 'softDeep'),
    logo('ar logo', [64, y + 40, 210, 118], 'end', 'onDeep'), logo('en logo', [806, y + 40, 210, 118], 'end', 'onDeep'),
    ...across('office', '!logo', [64, y + 50, 270, 104], 'office', 'name', 32, 'onDeep', { align: 'end' }),
  ]
}
/** The Arabic name ends at right, the English one begins at the edge. title: how far below the top of the name the job title stands. */
const bothNames = (when: string, right: number, w: number, y: number, title: number, h: number): Layer[] => [
  text('nameAr', `both ${when}`, [right - w, y, w, 80], ['$nameAr'], 'name', 39, 'onDeep', named),
  text('titleAr', `both ${when}`, [right - w, y + title, w, h], ['$titleAr'], 'text', 24, 'softDeep'),
  text('nameEn', `both ${when}`, [64, y, w, 80], ['$nameEn'], 'name', 39, 'onDeep', named),
  text('titleEn', `both ${when}`, [64, y + title, w, h], ['$titleEn'], 'text', 24, 'softDeep'),
]
const bothOffices = (when: string, right: number, w: number, y: number): Layer[] => [
  text('officeAr', `both ${when}`, [right - w, y, w, 34], ['$officeAr'], 'strong', 22, 'onDeep'),
  text('officeEn', `both ${when}`, [64, y, w, 34], ['$officeEn'], 'strong', 21, 'onDeep'),
]
/** An upright picture ends with the sender's name once more, woven and quiet, in the part that a phone may cover. */
const foot = (h: number, colors: Colour[]): Layer[] => (isUpright(h) ? band('', [0, 1786, 1080, 78], { sides: 0, colors }) : [])
/** The same lines on another ground. On a light one the logo keeps its own colours. */
const on = (ink: 'ink' | 'onBrand', soft: 'soft' | 'softBrand', layers: Layer[]): Layer[] => layers.map(l =>
  l.kind === 'text' ? { ...l, color: l.color === 'onDeep' ? ink : soft }
    : l.kind === 'picture' && l.from === 'logo' ? { ...l, ink: ink === 'ink' ? undefined : ink }
    : l) as Layer[]

/** Cloth: the sender's own band is the picture, woven between two rows of the day's sign. The light one: a logo keeps its colours. */
const cloth = (h: number, wide: number, floor: number, k: number): Look => {
  const f = (floor - wide) / 400, y = (n: number) => wide + n * f // the words are spread over the room between the cloth and the sender
  return { id: 'cloth', ...page(h), layers: [
    shape('ground', '', [0, 0, 1080, h], 'cream'),
    ...band('', [0, 0, 1080, wide], {}, 'cloth'),
    text('greetingAr', 'both', [64, y(48), 952, 214 * f], ['$greetingAr'], 'poster', 112 * k, 'ink', middle),
    text('greetingEn', 'both', [64, y(257), 952, 84 * f], ['$greetingEn'], 'big', 62 * k, 'brandText', middle),
    text('greetingAr', 'ar', [64, y(32), 952, 244 * f], ['$greetingAr'], 'poster', 134 * k, 'ink', middle),
    text('wishAr', 'ar', [64, y(280), 952, 48 * f], ['$wishAr'], 'text', 29 * k, 'soft', middle),
    text('greetingEn', 'en', [64, y(69), 952, 170 * f], ['$greetingEn'], 'poster', 116 * k, 'ink', middle),
    text('wishEn', 'en', [64, y(268), 952, 48 * f], ['$wishEn'], 'text', 30 * k, 'soft', middle),
    shape('rule', '', [64, floor, 952, 2], 'line'),
    ...on('ink', 'soft', sender(h, floor - 2)),
  ] }
}

/** Drawing: one warm drawing for each day. The words stand where it leaves them room, so they are placed from there. */
const drawing = (h: number, floor: number): Look => ({ id: 'picture', ...page(h), layers: [
  art('picture', 'picture', '', [0, 0, 1080, h]),
  text('greetingAr', 'both', [70, 0, 940, 172], ['$greetingAr'], 'poster', 118, 'onSky', onPicture),
  text('greetingEn', 'both', [80, 176, 920, 66], ['$greetingEn'], 'big', 50, 'softSky', onPicture),
  text('greetingAr', 'ar', [70, 0, 940, 180], ['$greetingAr'], 'poster', 130, 'onSky', onPicture),
  text('wishAr', 'ar', [90, 188, 900, 54], ['$wishAr'], 'text', 28, 'softSky', onPicture),
  text('greetingEn', 'en', [70, 6, 940, 166], ['$greetingEn'], 'poster', 112, 'onSky', onPicture),
  text('wishEn', 'en', [90, 186, 900, 54], ['$wishEn'], 'text', 30, 'softSky', onPicture),
  ...sender(h, floor),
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
  ...sender(h, floor),
  ...foot(h, ['deep', 'edge', 'spark']),
] })

/** Words: nothing but the greeting, as large as it goes, and one small sign of the day. apart: more room between the two languages. */
const words = (h: number, top: number, room: number, floor: number, apart = 0): Look => ({ id: 'words', ...page(h), layers: [
  shape('ground', '', [0, 0, 1080, h], 'brand'),
  art('sign', 'sign', '!en', [64, top, 150, 150], '', { colors: ['spark', 'brand'] }),
  art('sign', 'sign', 'en', [866, top, 150, 150], '', { colors: ['spark', 'brand'] }),
  text('greetingAr', 'both', [58, top + 150, 964, room * 0.62], ['$greetingAr'], 'poster', 250, 'onBrand', large),
  text('greetingEn', 'both', [64, top + 150 + room * 0.63 + apart, 952, room * 0.28], ['$greetingEn'], 'poster', 118, 'onBrand', large),
  text('greetingAr', 'ar', [58, top + 176, 964, room * 0.82], ['$greetingAr'], 'poster', 286, 'onBrand', large),
  text('greetingEn', 'en', [64, top + 164, 952, room * 0.84], ['$greetingEn'], 'poster', 250, 'onBrand', large),
  ...on('onBrand', 'softBrand', sender(h, floor)), ...foot(h, ['brand', 'brandLine', 'spark']),
] })

export const GREETINGS = {
  cloth: { square: cloth(1080, 470, FOOT.square, 1), chat: cloth(1350, 660, FOOT.chat, 1.08), upright: cloth(1920, 940, FOOT.upright, 1.2) },
  picture: { square: drawing(1080, FOOT.square), chat: drawing(1350, FOOT.chat), upright: drawing(1920, FOOT.upright) },
  scene: { square: scene(1080, 402, FOOT.square), chat: scene(1350, 520, FOOT.chat), upright: scene(1920, 800, FOOT.upright) },
  words: { square: words(1080, 72, 640, FOOT.square), chat: words(1350, 96, 850, FOOT.chat, 32), upright: words(1920, 260, 1040, FOOT.upright) },
}
