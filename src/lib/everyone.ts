// One HTML file for the whole office. Everyone finds their own name, copies their signature and saves their greeting.
// It needs no server and no internet, so it can lie in a shared folder or on the web pages of the office.
import { browserKit, dataAddress, pictureForMail, pngFrom, type Loaded, type Pictures } from './browser.ts'
import { painted, palette, readable, threads, type Palette } from './colour.ts'
import { fieldsIn, type Design, type Shape } from './design.ts'
import { isWebFolder, oneByOne, pagesOf, signaturesOf, type Job } from './handover.ts'
import { html, jsonForScript, type Html } from './html.ts'
import type { Picture } from './layout.ts'
import type { Day } from './occasions.ts'
import type { Mark } from './page.ts'
import { nameOf, type Field, type Office, type Person } from './person.ts'
import { isCut, readPhone, type Country } from './phone.ts'
import { EVERYONE } from './say.ts'
import { byName } from './staff.ts'
import { bare, type Both, type Lang } from './text.ts'
import { cutsOf } from './type.ts'
import { letters, letterSign, nameSign, weave } from './weave.ts'

/** The data inside the file. everyone-page.ts shows it, and lays out every page anew with the same code. */
export type Handout = {
  language: Lang                      // for a browser that speaks neither Arabic nor English
  office: Office
  people: Person[]                    // names and what else is printed. Never a photo or a staff number.
  signature?: Design
  greetings: Design[]
  shape?: Shape                       // of the greeting that is shown first
  until?: Day                         // after this day the greeting is not shown any more
  mobiles: boolean                    // the mobile numbers are in the file
  ask?: Person                        // who answers questions
  pictures: Record<string, Inside>
  // The pictures of the signatures in the public folder: cutOf(picture) -> address. Without a folder the signatures have none.
  addresses?: Record<string, string>
}
/** A picture in the file. A photo has no data, only its size, because the signature leads to it on the web. */
type Inside = Picture & { data?: string; inks?: Record<string, { w: number; h: number; data: string }> }

export type EveryoneParts = { script: string; style: string; notice: string }       // made by the build. notice: the licences of what is inside
/**
 * WOFF2, only what the greetings use. weight: '700', or '400 900' for a file that holds them all. range: which letters come
 * from this file, as in unicode-range.
 */
export type Font = { family: string; weight: string; range?: string; data: Blob }
export type EveryoneOptions = {
  colour: string; second?: string     // of the company
  mobiles?: boolean                   // puts the mobile numbers in. Usually they stay out, and everyone types their own.
  ask?: string                        // the e-mail address for questions
  until?: Day                         // see offeredUntil()
  fonts?: Font[]
  shape?: Shape                       // the greeting that is shown first. Everyone finds the others, too.
}

export async function everyonePage(
  job: Job,
  parts: EveryoneParts,
  { colour, second, mobiles = false, ask = '', until, fonts = [], shape }: EveryoneOptions,
): Promise<Blob> {
  const designs = job.designs.filter(({ kind }) => kind === 'signature' || kind === 'greeting')
  const signature = designs.find(({ kind }) => kind === 'signature'), web = isWebFolder(job.office.pictureFolder)
  const { people, office, pictures } = onlyShared(job, designs, mobiles, leadsToPhotos(job))

  // Lays out every page once, only to see which pictures and which colours of the logo are needed.
  const asked = new Map<string, Set<string>>(), kit = browserKit(pictures)
  const watching = {
    ...kit,
    picture: (name: string, ink?: string) => {
      asked.set(name, (asked.get(name) ?? new Set()).add(ink ?? ''))
      return kit.picture(name, ink)
    },
  }
  for await (const person of oneByOne({ ...job, people }, 'page')) pagesOf(person, { designs, office, kit: watching })
  const inside: Handout['pictures'] = {}
  for (const [name, inks] of asked) {
    const picture = pictures.get(name)
    if (!picture) continue
    const { w, h, middle, zoom, pale } = picture
    inside[name] = {
      w, h,
      ...(middle && { middle }),
      ...(zoom && { zoom }),
      ...(pale && { pale }),
      ...(name === LOGO && {
        data: await dataAddress(await pngFrom(picture)),
        inks: Object.fromEntries(await Promise.all([...inks].filter(Boolean).map(async ink => {
          const made = kit.picture(name, ink) as Loaded
          return [ink, { w: made.w, h: made.h, data: await dataAddress(await pngFrom(made)) }] as const
        }))),
      }),
    }
  }

  const folder = { ...office, pictureFolder: job.office.pictureFolder }, address = ask.trim().toLowerCase()
  const addresses = web
    ? (await signaturesOf({ ...job, people, pictures, kit, office: folder, progress: undefined }, 'web')).addresses
    : undefined
  const data: Handout = {
    language: job.language,
    office,
    people,
    greetings: designs.filter(({ kind }) => kind === 'greeting'),
    mobiles,
    pictures: inside,
    ...(signature && { signature }),
    ...(shape && { shape }),
    ...(until && { until }),
    ...(address && { ask: people.find(({ email }) => email?.toLowerCase() === address) ?? { id: '', email: address } }),
    ...(addresses && { addresses: Object.fromEntries(addresses) }),
  }
  const { icon, logo, style } = await clothes(office, pictures, palette(colour, second), designs.some(({ plate }) => plate))
  const needed = cutsOf(data.greetings[0]?.letters).map(({ family }) => family.split(',')[0]) // nobody carries letters that are not on the page
  const faces = await Promise.all(fonts.filter(({ family }) => needed.includes(family)).map(async ({ family, weight, range = 'U+0-10FFFF', data }) => {
    const rules = [
      `font-family:"${family.replace(/["\\]/g, '')}"`,
      `font-weight:${weight.replace(/[^\d ]/g, '')}`,
      `unicode-range:${range.replace(/[^U+\dA-F?, -]/gi, '')}`,
      `src:url(${await dataAddress(data)})`,
    ]
    return `@font-face{${rules.join(';')}}`
  }))
  const page = await wholePage(data, { icon, logo, script: parts.script, notice: parts.notice, style: style + parts.style, faces: faces.join('') })
  return new Blob([page], { type: 'text/html' })
}

// ---- what everybody may see

/** The photos in the signatures lie in a public folder. Then the page holds their addresses, so everybody with the page can open them. */
export const leadsToPhotos = ({ people, office, designs, pictures }: Pick<Job, 'people' | 'office' | 'designs' | 'pictures'>): boolean =>
  isWebFolder(office.pictureFolder) && fieldsIn(designs.filter(({ kind }) => kind === 'signature')).includes('photo')
    && people.some(({ photo = '' }) => pictures.has(photo))

/** Where a mobile number stands in some lists, other than in its own column. */
const BESIDE: readonly Field[] = ['phone', 'ext', 'titleAr', 'titleEn', 'deptAr', 'deptEn']
/**
 * Can this be the mobile number of somebody, or hold one? Only what is surely a landline or a service number is none, or what is too short.
 * "011 200 0001 / 0500000110", a number from abroad or one with a digit missing may be anything.
 */
function mayBeMobile(text: string, home?: Country): boolean {
  if ((text.match(/\p{N}/gu) ?? []).length < 7) return false
  const { state, kind } = readPhone(text, home)
  return state !== 'example' && kind !== 'landline' && kind !== 'other'
}
/** Whose office phone stays out of the page together with the mobile numbers. */
export const phonesLeftOut = (people: Person[], { home }: Office): Person[] => people.filter(({ phone = '' }) => mayBeMobile(phone, home))

/** The name of the logo in the file. The one that it came with may tell something. */
const LOGO = 'logo'

/**
 * Whoever gets the file can look into it. So it holds the names and what is printed: never a photo or a staff number, and no mobile
 * number unless the office wants it, also when it stands in the column for the office phone, see mayBeMobile(). Nothing else may tell them either: a photo
 * is called after its place, the list has the order of the alphabet, and our own ids, which say when somebody was added, stay here.
 */
function onlyShared({ people, office, pictures, language }: Job, designs: Design[], mobiles: boolean, photos: boolean) {
  const never: Field[] = ['photo', 'number', ...(mobiles ? [] : ['mobile' as const])]
  const fields = [...new Set<Field>(['nameAr', 'nameEn', ...fieldsIn(designs)])].filter(field => !never.includes(field))
  const isShared = (field: Field, text: string) => !isCut(text) && (mobiles || !BESIDE.includes(field) || !mayBeMobile(text, office.home))
  const { pictureFolder: _folder, logo = '', ...details } = office, own = pictures.get(logo)
  const shared: Pictures = new Map(own ? [[LOGO, own]] : [])
  const list = byName(people, language).map((person, i): Person => {
    const { version, short } = person, id = String(i + 1), photo = photos && pictures.get(person.photo ?? '')
    if (photo) shared.set(id, photo)
    return {
      id,
      ...(version && { version }),
      ...(short && { short }),
      ...Object.fromEntries(fields.map(field => [field, person[field]]).filter(([field, text]) => text && isShared(field as Field, text))),
      ...(photo && { photo: id }),
    }
  })
  return { people: list.filter(person => nameOf(person)), office: { ...details, ...(own && { logo: LOGO }) }, pictures: shared }
}

// ---- the clothes of the page: it belongs to the office, not to us

/**
 * The colours of the page, its band and its logo. Below the band there is more and more white in the colour of the office, and every
 * word can still be read, whatever this colour is.
 */
async function clothes(office: Office, pictures: Pictures, colours: Palette, plate: boolean) {
  const { brand, onBrand } = colours, light = (share: number) => painted(brand, '#ffffff', share), ground = light(0.16)
  const { officeAr = '', officeEn = '' } = office, name = bare(officeAr || officeEn), picture = pictures.get(LOGO)
  const isWhole = plate || !picture?.logo?.sign // a logo that cannot be shown in one colour
  // A wide logo looks as large as a high one when both cover the same area.
  const shape = picture ? picture.w / picture.h : 1, w = Math.min(110, 40 * shape, Math.sqrt(1290 * shape)), h = w / shape
  const src = picture && await dataAddress(await pictureForMail({
    kind: 'image', id: LOGO, src: LOGO, alt: '', radius: 0,
    ...(!isWhole && { ink: onBrand }),
    box: { x: 0, y: 0, w: w * 1.5, h: h * 1.5 }, // a phone shows three points for one
    full: picture,
    crop: { x: 0, y: 0, w: picture.w, h: picture.h },
  }, pictures))

  const letter = letters(name)[0], small = 36 / Math.max(w, h)
  const sign = src
    ? html`<image href="${src}" x="${24 - (w * small) / 2}" y="${24 - (h * small) / 2}" width="${w * small}" height="${h * small}"/>`
    : html`${letter ? pathsOf(letterSign(letter, { x: 6, y: 6, w: 36, h: 36 }, [brand, onBrand, onBrand])) : ''}`
  // The band of the name is a pattern as wide as a whole number of points on every screen, so that no seam shows.
  const once = (nameSign(name)[0]!.length * 30) / 17, tile = Math.round((once * Math.ceil(200 / once)) / 40) * 40
  const band = pathsOf(weave(name, { x: 0, y: 0, w: tile, h: 30 }, threads(colours), { sides: 1 }))
  const values = {
    brand, onBrand,
    quietOnBrand: readable(painted(onBrand, brand, 0.86), [brand], 4.5),
    ground,
    bar: light(0.1), rule: light(0.31), hole: light(0.33),
    strong: readable(brand, [ground], 4.5),
    quiet: readable('#4a5765', [ground], 4.5),
    wrong: readable('#b8240e', [ground], 4.5),
    edge: readable('#6b7b8f', [ground], 3),
    logo: `${w.toFixed(1)}px`,
    band: `url(${svgAddress(tile, 30, band)})`,
  }
  return {
    icon: svgAddress(48, 48, html`<rect width="48" height="48" rx="9" fill="${isWhole && src ? '#ffffff' : brand}"/>${sign}`),
    logo: src ? html`<img src="${src}" alt=""${isWhole ? html` class="plate"` : ''}>` : html``,
    style: `:root{${Object.entries(values).map(([name, value]) => `--${name}:${value}`).join(';')}}`,
  }
}
const pathsOf = (marks: Mark[]): Html[] => marks.map(({ d, fill = 'none' }) => html`<path d="${d}" fill="${fill}"/>`)
const svgAddress = (w: number, h: number, inside: Html | Html[]): string => 'data:image/svg+xml;base64,'
  + btoa(html`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inside}</svg>`.text)

// ---- the file

/**
 * The rule in the first line lets only our two scripts run and allows no connection at all. So nobody has to believe
 * that the file keeps its data to itself: the browser sees to it.
 *
 * The fonts are half of the file and come last. On a slow phone the names are there long before them.
 */
async function wholePage(
  data: Handout,
  { icon, logo, script, style, faces, notice }: { icon: string; logo: Html; script: string; style: string; faces: string; notice: string },
): Promise<string> {
  const rule = [
    "default-src 'none'",
    `script-src '${await hashOf(FIRST)}' '${await hashOf(script)}'`,
    `style-src '${await hashOf(style)}' '${await hashOf(faces)}'`,
    "style-src-attr 'unsafe-inline'",
    'img-src data: blob:',
    'font-src data:',
    "base-uri 'none'",
    "form-action 'none'",
  ].join(';')
  const { language, office: { officeAr = '', officeEn = '' } } = data
  const inBoth = (id: string, { ar, en }: Both, hidden = html``): Html =>
    html`<div class="still" id="${id}"${hidden}><p lang="ar" dir="rtl">${ar}</p><p lang="en" dir="ltr">${en}</p></div>`
  const start = html`<!DOCTYPE html>
<html lang="${language}" dir="${language === 'ar' ? 'rtl' : 'ltr'}">
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${rule}">
<meta name="viewport" content="width=device-width">
<meta name="robots" content="noindex">
<meta name="format-detection" content="telephone=no">
<title>${(language === 'ar' ? officeAr || officeEn : officeEn || officeAr)}: ${EVERYONE.title[language]}</title>
<link rel="icon" href="${icon}">
`
  const body = html`<body>
${PENCIL}
<header>
<div class="wide">${logo}${officeAr && html`<b lang="ar">${officeAr}</b>`}${officeEn && html`<b lang="en">${officeEn}</b>`}
<button type="button" hidden></button></div>
<div class="band"></div>
</header>
<main class="wide">${inBoth('plain', EVERYONE.plain)}${inBoth('old', EVERYONE.old, html` hidden`)}</main>
<footer class="wide" hidden></footer>
`
  return `${start}<script>${FIRST}</script>
<style>${style}</style>
${body}<script type="application/json" id="data">${jsonForScript(data)}</script>
<script>${script}</script>
<style>${faces}</style>
<!--
${notice.replaceAll('--', '-')}
-->
</html>
`
}

/**
 * Runs first, in words that every browser knows. It takes the language of the browser, and hides the sentence for previews that show a
 * file but do not run it. When the other script fails before it has drawn the page, somebody reads why.
 */
const FIRST = `(function (page) {
  var known = /\\b(ar|en)\\b/.exec((navigator.languages || [navigator.language]).join())
  if (known) { page.lang = known[1]; page.dir = known[1] === 'ar' ? 'rtl' : 'ltr' }
  page.className = 'runs'
  onerror = function () { var old = document.getElementById('old'); if (old) old.hidden = false }
})(document.documentElement)`

/** Makes a line look as if it was drawn with a pencil. The same one stands in index.html. */
const PENCIL = html`<svg class="pencil" aria-hidden="true"><filter id="pencil" x="-15%" y="-25%" width="130%" height="150%">
<feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="4" result="shake"/>
<feDisplacementMap in="SourceGraphic" in2="shake" scale="1.7" xChannelSelector="R" yChannelSelector="G" result="line"/>
<feTurbulence type="fractalNoise" baseFrequency="1.25" numOctaves="2" seed="9" result="paper"/>
<feColorMatrix in="paper" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3.6 2.75" result="grain"/>
<feComposite in="line" in2="grain" operator="in"/>
</filter></svg>`

async function hashOf(text: string): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
  return 'sha256-' + btoa(String.fromCharCode(...hash))
}
