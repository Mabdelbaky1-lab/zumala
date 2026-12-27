// What an office has chosen, as plain data. It is saved in the project file, and designsOf() makes the finished designs from it.
// Every change makes new settings and leaves the old ones as they are, so "Undo" only has to keep them.
import { CORNERS, cornersOf, withChange, type Change, type Changes, type Corners } from './change.ts'
import {
  dress, formatOf, printedIn, type Design, type Format, type Kind, type Letters, type Look, type Phrases, type QrCode, type Shape,
} from './design.ts'
import { lookOf } from './looks.ts'
import { occasionsFrom, today, written, type Coming, type Day, type Occasion } from './occasions.ts'
import { languageOf, type Office, type Person, type Version } from './person.ts'
import { clean, cleanLines, fold, latinDigits, type Lang } from './text.ts'
import { certificateWords, hours, type Certificate, type Facts } from './words.ts'

/** version: the languages. Left out, they follow from the list. */
type Chosen = { look: string; version?: Version }

export type Settings = {
  colour: string                                       // of the company, #rrggbb
  second?: string                                      // another strong colour of it
  plate?: boolean                                      // the logo stands on a white plate wherever the ground is coloured
  nameInLogo?: boolean                                 // the logo shows the name of the company already, so it is not written beside it
  signature: Chosen
  // exact: for a card printer in the office, without the edge that a print shop cuts away
  // format: left out, the one for which the look was drawn. code: a QR code on the back
  card: Chosen & { exact?: boolean; format?: Format; code?: QrCode }
  greeting: Chosen & {
    shape: Shape
    day?: Occasion                                     // left out: the next one
    dates?: Partial<Record<Occasion, Day>>             // set by hand after the moon was seen
    dayColours?: boolean                               // left out: as the look starts
    letters?: Letters                                  // of the large words
  }
  certificate: Chosen & {
    kind: Certificate
    facts: Record<Lang, Facts>
    date?: Day
    signer?: string                                    // the id of a person in the list. Left out: the general manager. '': nobody
    people: string[]                                   // the ids of those who get one
    letters?: Letters
  }
  texts: Record<string, Phrases>                       // own words instead of the usual ones. They stay with their occasion.
  changes: Record<string, Changes>                     // what was changed by hand. It holds for everyone.
}
export type Offering = Exclude<Kind, 'poster'>
export const KINDS: readonly Offering[] = ['signature', 'card', 'greeting', 'certificate']

/** How the page looks in its first second. */
export const START: Settings = {
  colour: '#1c50a8', signature: { look: 'weave' }, card: { look: 'weave' }, greeting: { look: 'cloth', shape: 'square' },
  certificate: { look: 'weave', kind: 'thanks', facts: { ar: {}, en: {} }, people: [] }, texts: {}, changes: {},
}

/** The occasion of the greeting with its date: the chosen one, or the next one from this day on. */
export function occasionOf({ greeting }: Settings, from: Day = today()): Coming {
  const coming = occasionsFrom(from, greeting.dates)
  return coming.find(({ day }) => day === greeting.day) ?? coming.find(({ inDays }) => inDays >= -FRESH)!
}

/**
 * Greetings for Ramadan go out before it and in its first days. After a week an office thinks of the next occasion: in 2027 the
 * Founding Day falls into the middle of Ramadan.
 */
const FRESH = 7

/** Everything that is made for an office, ready for layout(). from: the day of today, which decides about the next occasion. */
export function designsOf(settings: Settings, office: Office, people: Person[], from: Day = today()): Design[] {
  const { colour, second, plate, nameInLogo, card, greeting, certificate } = settings
  const usual = languageOf(people)
  const { day } = occasionOf(settings, from)
  const nameless = nameInLogo && office.logo ? ['officeAr', 'officeEn'] : []
  // Everybody finds the square and the upright greeting. The one for a chat is only made for an office that has chosen it.
  const offered = (kind: Offering) => (kind === 'card' ? lookOf(kind, card.look, card.format, card.code) : lookOf(kind, settings[kind].look))
  const pagesOf = (kind: Offering): Look[] => offered(kind).pages.filter(({ part }) => part !== 'chat' || greeting.shape === 'chat')
  const made = (kind: Offering): Design[] => pagesOf(kind).map(look => {
    // The back says where a lost card belongs, so the name stays there
    const own = settings.changes[changesOf(look)] ?? {}, off = look.part === 'back' ? [] : nameless
    return dress(look, {
      colour,
      second,
      plate,
      version: settings[kind].version ?? usual,
      changes: { ...own, ...Object.fromEntries(off.map(id => [id, { hidden: true, ...own[id] }])) },
      texts: { ...(kind === 'certificate' && signedBy(signerOf(people, settings))), ...settings.texts[wordsOf(settings, kind, from)] },
      // Whoever finds the card learns no number that the signature keeps back
      ...(kind === 'card' && { code: card.code, hideMobile: card.code === 'contact' && !printedIn(made('signature')).has('mobile') }),
      ...(kind === 'greeting' && { day, dayColours: greeting.dayColours, letters: greeting.letters }),
      ...(kind === 'certificate' && {
        usual: certificateWords(certificate.kind, factsOf(certificate, office, from)),
        letters: certificate.letters,
        only: ticked(people, settings).map(({ id }) => id),
      }),
    })
  })
  return KINDS.flatMap(made)
}

/** No sentence can do without the names of the company and of the course. When one is missing here, the other language has it. */
function factsOf({ kind, facts, date }: Settings['certificate'], { officeAr, officeEn }: Office, from: Day): Record<Lang, Facts> {
  const of = (lang: Lang, office = '', course = ''): Facts => {
    const n = Number(latinDigits(facts[lang].hours ?? '')) // a plain number is said the way this sentence needs it, «ساعتان» or «ساعتين»
    return {
      date: written(date ?? from, lang),
      ...facts[lang],
      office,
      course,
      ...(n >= 0 && { hours: n ? hours(n, lang, kind === 'finished') : undefined }), // words such as "two days" stay as they are
    }
  }
  const [ar, en] = [clean(facts.ar.course ?? ''), clean(facts.en.course ?? '')]
  return { ar: of('ar', officeAr || officeEn, ar || en), en: of('en', officeEn || officeAr, en || ar) }
}
/** What nobody has typed yet although this kind of certificate cannot do without it. */
export const missingFact = ({ certificate: { kind, facts } }: Settings): 'course' | undefined =>
  (kind === 'thanks' || clean(facts.ar.course ?? '') || clean(facts.en.course ?? '') ? undefined : 'course')

/** Who gets a certificate. Somebody who has left the list keeps the tick, but nothing is made for them. */
export const ticked = (people: Person[], { certificate }: Settings): Person[] =>
  people.filter(({ id }) => certificate.people.includes(id))

/** As fold() writes it. A title that says more is another one: the deputy of the general manager, or that of the sales. */
const GENERAL_MANAGER = /^(general manager|g ?m|(ال)?مديره? (ال)?عامه?)$/
/** Who signs the certificates: the chosen person, or the general manager as long as nobody has chosen. */
export const signerOf = (people: Person[], { certificate: { signer } }: Settings): Person | undefined =>
  people.find(({ id, titleAr = '', titleEn = '' }) =>
    (signer === undefined ? [titleAr, titleEn].some(title => GENERAL_MANAGER.test(fold(title))) : id === signer))
const signedBy = (person?: Person): Phrases =>
  ({ signerAr: person?.nameAr, signerEn: person?.nameEn, signerTitleAr: person?.titleAr, signerTitleEn: person?.titleEn })

/**
 * Where the changes of a page are kept. All shapes of a greeting share theirs. The two formats of a card do not, and only the one that the
 * look does not have by itself is named: so what version 1.0 has saved stays where it belongs.
 */
function changesOf({ kind, id, part, ...size }: Pick<Look, 'kind' | 'id' | 'part' | 'w' | 'h'>): string {
  if (kind !== 'card') return `${kind}.${id}`
  const format = formatOf(size), isOther = format !== formatOf(lookOf('card', id).pages[0]!)
  return `card.${id}.${isOther ? `${format}.` : ''}${part}`
}
/** Where own words are kept: each occasion and each certificate has its own. */
const wordsOf = (settings: Settings, kind: Offering, from: Day): string =>
  (kind === 'greeting' ? `greeting.${occasionOf(settings, from).day}`
    : kind === 'certificate' ? `certificate.${settings.certificate.kind}`
    : kind)

/** What was changed by hand on this part, for the panel. */
export const changeOf = (settings: Settings, design: Look, id: string): Change | undefined => settings.changes[changesOf(design)]?.[id]
/** One change that holds for everybody. Without a change these parts are as designed again. */
export const changeParts = (settings: Settings, design: Look, ids: string | string[], change?: Change): Settings =>
  ({
    ...settings,
    changes: { ...settings.changes, [changesOf(design)]: withChange(settings.changes[changesOf(design)] ?? {}, ids, change) },
  })

/** "Corners: Square, Rounded, Circle" for the photo of everybody. The shape that the look has by itself is no change. */
export function changeCorners(settings: Settings, design: Design, corners: Corners): Settings {
  const look = lookOf(design.kind as Offering, design.id, formatOf(design)).pages.find(({ part }) => part === design.part)!
  const { corners: _, ...rest } = changeOf(settings, design, 'photo') ?? {}
  return changeParts(settings, design, 'photo', { ...rest, ...(corners !== cornersOf(look) && { corners: CORNERS[corners] }) })
}
/**
 * Own words for the greeting of this occasion, for the back of the card or for this kind of certificate. An empty text brings
 * the usual words back.
 */
export function changeWords(settings: Settings, kind: Offering, words: Phrases, from: Day = today()): Settings {
  const place = wordsOf(settings, kind, from)
  const all = Object.entries({ ...settings.texts[place], ...words }).filter(([, text]) => cleanLines(text ?? ''))
  return { ...settings, texts: { ...settings.texts, [place]: Object.fromEntries(all) } }
}
