// What the project knows about Arabic and English text. No drawing and no measuring here.

export type Dir = 'ltr' | 'rtl'
export type Lang = 'ar' | 'en'
export type Both = { ar: string; en: string }

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFC]/
const LETTER = /\p{L}/u

export const hasArabic = (text: string): boolean => ARABIC.test(text)
export const hasLatin = (text: string): boolean => /\p{Script=Latin}/u.test(text)

/** A line takes its direction from its first letter. Digits and signs do not count. */
export function dirOf(text: string): Dir {
  for (const sign of text) if (LETTER.test(sign)) return ARABIC.test(sign) ? 'rtl' : 'ltr'
  return 'ltr'
}

/**
 * Marks for a value that always reads left to right: a phone number, an address.
 * Without them "+966 52 200 0967" turns into "0967 200 52 966+" inside an Arabic line.
 * U+2066 to U+2069 would be the modern choice, but Safari ignores them on a canvas.
 */
export const LTR_ON = '\u202A'
export const LTR_OFF = '\u202C'
export const ltr = (value: string): string => value && LTR_ON + value.replaceAll(' ', '\u00A0') + LTR_OFF
export const withoutMarks = (text: string): string => text.replace(/[\u200E\u200F\u202A\u202C]/g, '')

/**
 * What stands between two such values, like the bracket in "huda@example.com (example.com)", belongs to the line and not
 * to the values. Old and new programs decide this differently. A mark of the line on both sides leaves nothing to decide.
 */
export function anchor(text: string, dir: Dir): string {
  if (text.startsWith(LTR_ON) && text.indexOf(LTR_OFF) === text.length - 1) return text // a value on its own
  const mark = dir === 'rtl' ? '\u200F' : '\u200E'
  return text.replaceAll(LTR_ON, mark + LTR_ON).replaceAll(LTR_OFF, LTR_OFF + mark)
}

const INVISIBLE = /[\u0000-\u0008\u000E-\u001F\u007F-\u009F\u00AD\u061C\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF\uFFF9-\uFFFB]/g
const PRESENTATION_FORMS = /[\uFB50-\uFDCF\uFDF0-\uFDFF\uFE70-\uFEFC]+/g // letters copied out of a PDF

/** One line of typed or pasted text: no hidden signs, no double spaces, letters in their normal form. */
export const clean = (text: string): string =>
  text
    .replace(PRESENTATION_FORMS, forms => forms.normalize('NFKC'))
    .normalize('NFC')
    .replace(INVISIBLE, '')
    .replace(/\s+/g, ' ')
    .trim()

/** The same for words that a person writes on a page: the line breaks were typed on purpose. */
export const cleanLines = (text: string): string => text.split(/\r\n|\r|\n/).map(clean).join('\n').trim()

/** The digits ٠١٢٣ and ۰۱۲۳ as 0123, for reading a number. What a person typed is never changed. */
export const latinDigits = (text: string): string =>
  text.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, digit => String(digit.charCodeAt(0) & 15))

/** Two spellings of one word become the same: أحمد and احمد, مكتبة and مكتبه, "E-Mail" and "e mail". */
export const fold = (text: string): string =>
  latinDigits(text)
    .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2') // jobTitle
    .normalize('NFKD')
    .replace(/[\p{M}\u0640]/gu, '') // vowel signs, hamza, stretched letters
    .replace(/[ىی]/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ک/g, 'ك')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

// ---- names

/**
 * "د. هند", "Dr. Hind", «المهندس زياد», «م / زياد»: titles before a name. They are written, but they are not part of the name.
 * «السيد» and «الشيخ» are not here, because they can be names.
 */
const HONOUR = new RegExp(`^(?:(?:${[
  /(?:ال)?(?:مهندس|دكتور|أستاذ|استاذ|مستشار|محامي|بروفيسور)ة?(?:\s?\/|\s)/,
  /[أا]\. ?د\s?[./]/, // أ. د. for a professor
  /[دمأا](?:\s?[./]|\s)/,
  /(?:dr|engr?|mrs?|miss|ms|prof|arch)(?:\s?[./]|\s)/,
].map(title => title.source).join('|')})\\s*)+`, 'i')
export const bare = (name: string): string => clean(name).replace(HONOUR, '')

/**
 * "HUDA AL-WARRAQ", "huda al-warraq" and "Al-Warraq, Huda" become Huda Al-Warraq. Programs for staff lists write names like
 * this. Every other mixture of large and small letters was typed by somebody on purpose and stays.
 */
export function tidyName(name: string): string {
  const turned = clean(name).replace(/^([^,]+), ?([^,]+)$/, '$2 $1')
  if (!/\p{L}{3}/u.test(turned) || (turned !== turned.toUpperCase() && turned !== turned.toLowerCase())) return turned
  const large = (_: string, before: string, letter: string) => before + letter.toUpperCase()
  return turned.toLowerCase().split(' ').map((word, i) => (i && SMALL.test(word) ? word
    : word.replace(/(^|-)(\p{L})/gu, large).replace(/^([OD]['’])(\p{Ll})/u, large))).join(' ')
}
const SMALL = /^(bin|ibn|bint|ur|ul|de|da|dos|del|van|von|der)$/

// Words that belong to the next one
const PAIRED = 'عبد|أبو|ابو|أبي|ابي|بو|أم|ام|abd|abdul|abdel|abu|bu|umm' // one name in two words: عبد الرحمن, أبو بكر
const STYLED = 'السيدة?|الشيخة?|s[ae]yy?ed|syed|sha?ikh|sheikh'          // a title or a name, so the word after it stays with it
const CHILD = 'بن|ابن|بنت|bin|ibn|bint'                                 // of a father, not of a family
const CLAN = 'آل|ال|al|el|van|von|de'                                   // of a family: آل سعد, Al Harbi
const IN_NAMES = [PAIRED, STYLED, CHILD, CLAN].join('|')

const anyOf = (...words: string[]): RegExp => new RegExp(`^(${words.join('|')})$`, 'i')
const TIED = anyOf(IN_NAMES), TWO = anyOf(PAIRED, STYLED), SON_OF = anyOf(CHILD, 'ben')
const OF_FAMILY = anyOf(PAIRED, CLAN, 'der|den|del|dela|della|di|da|do|dos|das|la|las|los|le|du|st\\.?')
const JOINED = anyOf('ur', 'ul', 'ud', 'us') // "Shafiq ur Rehman": one name in three words
const LAST = anyOf('jr\\.?', 'sr\\.?', 'ii', 'iii', 'iv')

// Words that belong to the one before: صلاح الدين and "Salah Al-Din" are one name, and nobody has the family name الدين.
const FAITH = 'الدين|الإسلام|الاسلام|الرحمن|الهدى|الهدي|الزهراء|العابدين'
const FAITH_EN = 'd(?:ee|i)ne?|islam|r[ae]hman|h[ou]da|zahraa?|abid(?:ee|i)n|allah|ha[kq]q?'
const HALF = anyOf(FAITH, 'الله|الحق|الرب', `[ae]l[-’' ]?(?:${FAITH_EN})`, `(?:[ae]d-?|u[dl]-?)d(?:ee|i)ne?`, 'allah')
const ARTICLE = anyOf('al', 'el'), HALF_ALONE = anyOf(FAITH_EN) // "Salah Al Din", in three words
/** How many words from this one on are the second half of the name before them. */
const halfAt = (words: string[], at: number): number =>
  (at < 1 || at >= words.length ? 0 : HALF.test(words[at]!) ? 1
    : ARTICLE.test(words[at]!) && HALF_ALONE.test(words[at + 1] ?? '') ? 2 : 0)

/** The name that begins at this word: where the next one begins. */
function endOf(words: string[], start: number, tied: RegExp): number {
  let end = start + 1
  while (end < words.length) {
    const half = halfAt(words, end)
    if (!half && !tied.test(words[end - 1]!) && !JOINED.test(words[end - 1]!) && !JOINED.test(words[end]!)) break
    end += half || 1
  }
  return end
}
/** The family name at the end of a name: where it begins. */
function familyIn(words: string[], first: number): number {
  let family = words.length - (LAST.test(words.at(-1)!) ? 2 : 1)
  while (family > first && (OF_FAMILY.test(words[family - 1]!) || halfAt(words, family))) family--
  return family
}

/** First name and the rest. "عبد الرحمن" and "Abdul Rahman" are one first name, not two. */
export function splitName(full: string): { first: string; rest: string } {
  const name = clean(full)
  const title = name.match(HONOUR)?.[0] ?? ''
  const words = name.slice(title.length).split(' ')
  const first = endOf(words, 0, TIED)
  return { first: title + words.slice(0, first).join(' '), rest: words.slice(first).join(' ') }
}

/**
 * First name and family name: «محمد بن عبدالله السرحان» becomes «محمد السرحان». Only a proposal in a field; nothing is
 * shortened without a click.
 * Who has no family name in the list keeps the father: «سعد بن عبدالله بن محمد» becomes «سعد بن عبدالله».
 */
export function shortName(full: string): string {
  const name = clean(full), title = name.match(HONOUR)?.[0] ?? '', words = name.slice(title.length).split(' '), first = endOf(words, 0, TWO)
  let family = familyIn(words, first)
  if (family > first && JOINED.test(words[family - 1]!)) family = Math.max(first, family - 2)
  if (family <= first) return name
  if (!SON_OF.test(words[family - 1]!)) return title + [...words.slice(0, first), ...words.slice(family)].join(' ')
  return SON_OF.test(words[first]!) ? title + words.slice(0, endOf(words, first + 1, TWO)).join(' ') : name // only fathers and no family
}

/** The first letter as a sign of its own: ه stands as هـ, but د, ر and و never join to the left and stay alone. */
export function initial(full: string): string {
  const letter = bare(full).match(LETTER)?.[0] ?? ''
  return !hasArabic(letter) ? letter.toUpperCase() : /[اأإآدذرزوؤةىء]/.test(letter) ? letter : letter + '\u0640'
}

// ---- lines

type Width = (text: string) => number
const ROUNDING = 1e-6

/**
 * Short words that lead to the next one. A careful typesetter never ends a line with «في» or "Dr.", and never parts «عبد» from
 * «الرحمن», nor «صلاح» from «الدين».
 */
const LEADS = new RegExp(`^([وف]?(في|من|إلى|على|عن|مع|لا|ما|أن|إن|أو|كل)|يا|${IN_NAMES}|[دمأ]\\.|(dr|eng|mrs?|ms|prof)\\.?)$`, 'i')

/** Does this word belong to the one before? «الله» does not count, because in a wish it is no half of a name. */
const follows = (words: string[], at: number): boolean => halfAt(words, at) > 0 && !/^(الله|allah)$/i.test(words[at]!)

/** Does a line other than the last end with such a word? */
export const hangs = (lines: string[]): boolean =>
  lines.slice(0, -1).some((line, i) => {
    const last = line.slice(line.lastIndexOf(' ') + 1)
    return LEADS.test(last) || follows([last, ...lines[i + 1]!.split(' ')], 1)
  })

/** Words that stay together, as far as there is room for them. */
function* units(paragraph: string, width: Width, room: number): Generator<string> {
  let held: string[] = []
  const words = paragraph.split(' ')
  for (const [i, word] of words.entries()) {
    held.push(word)
    if (LEADS.test(word) || follows(words, i + 1)) continue
    while (held.length > 1 && width(held.join(' ')) > room + ROUNDING) yield held.shift()!
    yield held.join(' ')
    held = []
  }
  yield* held
}

/**
 * Breaks at spaces only. Arabic has no hyphens, so a word that is too wide stays whole. First as few lines as possible,
 * then no short leading word at the end of a line, and with `even` lines of about equal length, so that no word stands
 * alone on the last one. A break that a person typed stays where it is.
 */
export function wrap(text: string, width: Width, room: number, even = false): string[] {
  const lay = (most: number, together: boolean): string[] => text.split('\n').flatMap(paragraph => {
    const lines: string[] = []
    let line = ''
    for (const word of together ? units(paragraph, width, most) : paragraph.split(' ')) {
      const longer = line ? line + ' ' + word : word
      if (line && width(longer) > most + ROUNDING) {
        lines.push(line)
        line = word
      } else line = longer
    }
    return [...lines, line]
  })
  const plain = lay(room, false), near = lay(room, true), together = near.length === plain.length, best = together ? near : plain
  if (!even || best.length < 2 || text.includes('\n')) return best
  let low = room / 2, high = room
  for (let i = 0; i < 12; i++) {
    const middle = (low + high) / 2
    if (lay(middle, together).length > best.length) low = middle
    else high = middle
  }
  return lay(high, together)
}
