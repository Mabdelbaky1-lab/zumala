// One HTML file for the whole office. Everyone finds their own name, copies their signature and saves their greeting.
// It needs no server and no internet, so it can lie in a shared folder or on the web pages of the office.
import { browserKit, dataAddress, pngFrom, type Loaded, type Pictures } from './browser.ts'
import { palette } from './colour.ts'
import { fieldsIn, type Design } from './design.ts'
import { isWebFolder, oneByOne, pagesOf, signaturesOf, type Job } from './handover.ts'
import { html, jsonForScript, type Html } from './html.ts'
import type { Picture } from './layout.ts'
import type { Day } from './occasions.ts'
import { nameOf, type Field, type Office, type Person } from './person.ts'
import { isCut } from './phone.ts'
import { EVERYONE } from './say.ts'
import type { Both, Lang } from './text.ts'

/** The data inside the file. everyone-page.ts shows it, and lays out every page anew with the same code. */
export type Handout = {
  language: Lang
  office: Office
  people: Person[]                    // names and what else is printed. Never a photo or a staff number.
  signature?: Design
  greetings: Design[]
  shape?: 'square' | 'upright'        // of the greeting that is shown first
  until?: Day                         // after this day the greeting is not shown any more
  mobiles: boolean                    // the mobile numbers are in the file
  ask?: Person                        // who answers questions
  pictures: Record<string, Inside>
  // The pictures of the signatures in the public folder: cutOf(picture) -> address. Without a folder the signatures have none.
  addresses?: Record<string, string>
}
/** A picture in the file. A photo has no data, only its size, because the signature leads to it on the web. */
type Inside = Picture & { data?: string; inks?: Record<string, { w: number; h: number; data: string }> }

export type EveryoneParts = { script: string; style: string }                       // made by the build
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
  shape?: 'square' | 'upright'        // the greeting that is shown first. Everyone finds both.
}

export async function everyonePage(
  job: Job,
  parts: EveryoneParts,
  { colour, second, mobiles = false, ask = '', until, fonts = [], shape }: EveryoneOptions,
): Promise<Blob> {
  const { office, language } = job
  const designs = job.designs.filter(({ kind }) => kind === 'signature' || kind === 'greeting')
  const signature = designs.find(({ kind }) => kind === 'signature')
  const web = isWebFolder(office.pictureFolder)
  const withPhoto = web && signature && fieldsIn([signature]).includes('photo')
  const kept: Field[] = ['photo', 'number', ...(mobiles ? [] : ['mobile' as const])]
  const fields = [...new Set<Field>(['nameAr', 'nameEn', ...fieldsIn(designs)])].filter(field => !kept.includes(field))
  // Only what is printed goes in. A photo gets the id of the person as its name, because a file name can tell a staff number.
  const pictures: Pictures = new Map(job.pictures.has(office.logo ?? '') ? [[office.logo!, job.pictures.get(office.logo!)!]] : [])
  const people = job.people.filter(person => nameOf(person)).map((person): Person => {
    const { id, version, short, smaller, photo = '' } = person, seen = withPhoto && job.pictures.has(photo)
    if (seen) pictures.set(id, job.pictures.get(photo)!)
    return {
      id,
      ...(version && { version }),
      ...(short && { short }),
      ...(smaller && { smaller }),
      ...Object.fromEntries(fields.filter(field => person[field] && !isCut(person[field])).map(field => [field, person[field]])),
      ...(seen && { photo: id }),
    }
  })

  // Lays out every page once, only to see which pictures and which colours of the logo are needed.
  const asked = new Map<string, Set<string>>([[office.logo ?? '', new Set()]]), kit = browserKit(pictures)
  const watching = {
    ...kit,
    picture: (name: string, ink?: string) => {
      asked.set(name, (asked.get(name) ?? new Set()).add(ink ?? ''))
      return kit.picture(name, ink)
    },
  }
  for await (const person of oneByOne({ ...job, people }, 'page')) pagesOf(person, { designs, office, kit: watching })
  const addresses = web ? (await signaturesOf({ ...job, people, pictures, kit, progress: undefined }, 'web')).addresses : undefined

  const inside: Handout['pictures'] = {}
  for (const [name, inks] of asked) {
    const picture = pictures.get(name)
    if (!picture) continue
    const { w, h, middle, zoom, pale } = picture, isLogo = name === office.logo
    inside[name] = {
      w, h,
      ...(middle && { middle }),
      ...(zoom && { zoom }),
      ...(pale && { pale }),
      ...(isLogo && {
        data: await dataAddress(await pngFrom(picture)),
        inks: Object.fromEntries(await Promise.all([...inks].filter(Boolean).map(async ink => {
          const made = kit.picture(name, ink) as Loaded
          return [ink, { w: made.w, h: made.h, data: await dataAddress(await pngFrom(made)) }] as const
        }))),
      }),
    }
  }
  const { pictureFolder: _folder, ...shared } = office, address = ask.trim().toLowerCase()
  const data: Handout = {
    language,
    office: shared,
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
  const colours = Object.entries(palette(colour, second)).map(([role, value]) => `--${role}:${value}`).join(';')
  const faces = await Promise.all(fonts.map(async ({ family, weight, range = 'U+0-10FFFF', data }) => {
    const rules = [
      `font-family:"${family.replace(/["\\]/g, '')}"`,
      `font-weight:${weight.replace(/[^\d ]/g, '')}`,
      `unicode-range:${range.replace(/[^U+\dA-F?, -]/gi, '')}`,
      `src:url(${await dataAddress(data)})`,
    ]
    return `@font-face{${rules.join(';')}}`
  }))
  return new Blob([await wholePage(data, parts.script, `${faces.join('')}:root{${colours}}${parts.style}`)], { type: 'text/html' })
}

/**
 * The rule in the first line lets only our two scripts run and allows no connection at all. So nobody has to believe
 * that the file keeps its data to itself: the browser sees to it.
 */
async function wholePage(data: Handout, script: string, style: string): Promise<string> {
  const rule = [
    "default-src 'none'",
    `script-src '${await hashOf(FIRST)}' '${await hashOf(script)}'`,
    `style-src '${await hashOf(style)}'`,
    "style-src-attr 'unsafe-inline'",
    'img-src data: blob:',
    'font-src data:',
    "base-uri 'none'",
    "form-action 'none'",
  ].join(';')
  const { language, office } = data, name = office[language === 'ar' ? 'officeAr' : 'officeEn'] || office.officeAr || office.officeEn || ''
  const start: Html = html`<!DOCTYPE html>
<html lang="${language}" dir="${language === 'ar' ? 'rtl' : 'ltr'}">
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${rule}">
<meta name="viewport" content="width=device-width">
<meta name="robots" content="noindex">
<title>${name}: ${EVERYONE.title[language]}</title>
`
  // For previews in mail programs and chats, which show a file but do not run it.
  const both = ({ ar, en }: Both): Html => html`<p dir="rtl" lang="ar">${ar}</p><p dir="ltr" lang="en">${en}</p>`
  const still = html`<noscript>${both(EVERYONE.plain)}</noscript>\n<main id="old" hidden>${both(EVERYONE.old)}</main>`
  return `${start}<style>${style}</style>
<body>${still}
<script>${FIRST}</script>
<script type="application/json" id="data">${jsonForScript(data)}</script>
<script>${script}</script>
</body>
</html>
`
}

/** Runs first, in words that every browser knows. When the other script fails before it has drawn the page, somebody reads why. */
const FIRST = `onerror=function(){var p=document.getElementById('old');if(p)p.hidden=false}`

async function hashOf(text: string): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
  return 'sha256-' + btoa(String.fromCharCode(...hash))
}
