// Bytes -> text. Staff lists come in several encodings, and no file says which one it is.
import { hasArabic } from './text.ts'

export type Encoding = 'utf-8' | 'utf-16le' | 'utf-16be' | 'windows-1256' | 'iso-8859-6' | 'windows-1252'

/** other: the file can also be read in this encoding, and only somebody who knows the names can say which one is right. */
export function decode(bytes: Uint8Array): { text: string; encoding: Encoding; other?: Encoding } {
  const encoding = encodingOf(bytes), text = new TextDecoder(encoding).decode(bytes) // the decoder also drops the mark at the start
  if (encoding !== 'windows-1256') return { text, encoding }
  const iso = new TextDecoder('iso-8859-6').decode(bytes), here = strangeWords(text), there = strangeWords(iso)
  return there < here
    ? { text: iso, encoding: 'iso-8859-6', other: encoding }
    : { text, encoding, ...(there === here && iso !== text && { other: 'iso-8859-6' }) }
}

/**
 * The two old encodings for Arabic share half of their letters. Read the wrong way, an Arabic word gets French letters, empty
 * signs, or vowel marks that nobody writes in a list.
 */
const strangeWords = (text: string): number => text.slice(0, 100_000).split(/[\s,;"]+/)
  .filter(word => /\p{Script=Arabic}/u.test(word) && /[\p{Script=Latin}\u0080-\u009F\uFFFD×÷\u064C\u064D]|\u064B\p{L}/u.test(word)).length

function encodingOf(bytes: Uint8Array): Encoding {
  const [a, b, c] = bytes
  if (a === 0xef && b === 0xbb && c === 0xbf) return 'utf-8'
  if (a === 0xff && b === 0xfe) return 'utf-16le'
  if (a === 0xfe && b === 0xff) return 'utf-16be'
  return withoutMark(bytes) ?? (isUtf8(bytes) ? 'utf-8' : arabicOrLatin(bytes))
}

/** In UTF-16 every second byte is 0 (digits, commas, English) or 6 (Arabic). No other encoding has zeros at all. */
function withoutMark(bytes: Uint8Array): Encoding | undefined {
  const sample = bytes.subarray(0, 4000), hits = [0, 0]
  if (!sample.includes(0)) return undefined
  sample.forEach((byte, i) => { if (byte === 0 || byte === 6) hits[i % 2]!++ })
  const enough = sample.length / 2 * 0.8
  return hits[1]! >= enough ? 'utf-16le' : hits[0]! >= enough ? 'utf-16be' : undefined
}

function isUtf8(bytes: Uint8Array): boolean {
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    return true
  } catch {
    return false
  }
}

/** Arabic words are runs of high bytes. In "Muñoz" the high byte stands alone between English letters. */
function arabicOrLatin(bytes: Uint8Array): Encoding {
  let run = 0, alone = 0, words = 0
  for (let i = 0; i <= bytes.length; i++) {
    if (i < bytes.length && bytes[i]! >= 0x80) { run++; continue }
    if (run === 1) alone++
    if (run > 1) words++
    run = 0
  }
  return words >= alone ? 'windows-1256' : 'windows-1252'
}

/**
 * Repairs text that another program had already opened with the wrong encoding. "Ù‡Ø¯Ù‰" (Windows in English), "ظ‡ط¯ظ‰" (Windows in
 * Arabic) and "åÏì" (an old Arabic file on Windows in English) are all هدى. Returns undefined when there is nothing to repair for certain.
 */
export function mend(text: string): string | undefined {
  if (!/[^\u0000-\u007F]{2}/.test(text)) return undefined
  if (hasArabic(text)) {
    const better = SECOND['windows-1256'].test(text) ? asUtf8(text, 'windows-1256') : undefined
    return (better?.match(/\p{Script=Arabic}/gu)?.length ?? 0) > 1 ? better : undefined // one letter and a sign can also be meant: "3ط،"
  }
  return asUtf8(text, 'windows-1252') ?? asOldArabic(text)
}

/** Text that is still garbled, because more of it was lost than can be put right. */
export const isGarbled = (text: string): boolean => pairsIn(text, 'windows-1252') > 1 || pairsIn(text, 'windows-1256') > 1
/** "Ø¨Ø¯Ø±" too: it was Arabic once, and must not take the place of the English name. */
export const wasArabic = (text: string): boolean => hasArabic(text) || isGarbled(text)

/** The text again, read as UTF-8 this time. Only when nothing but Arabic, Western letters and usual signs comes out. */
function asUtf8(text: string, wrong: Wrong): string | undefined {
  const bytes = SECOND[wrong].test(text) && bytesOf(text, wrong)
  if (!bytes) return undefined
  const whole = isUtf8(bytes) ? bytes : withLostBytes(bytes, wrong), lost = whole.length - bytes.length
  if (!isUtf8(whole) || (lost && lost >= pairsIn(text, wrong))) return undefined // most of the letters have to be whole
  const better = new TextDecoder().decode(whole)
  return /^[\u0000-\u007F\u00A0-\u00FF\u0600-\u06FF\u200C-\u200F\u2010-\u2026€™]+$/.test(better) ? better : undefined
}

/**
 * ح is D8 AD and ف is D9 81. Read wrongly, their second byte is a sign that nobody sees, and some programs drop it. At the very end nothing
 * is put back: there a letter may just as well have been cut off, and a wrong name is worse than a circle around it.
 */
function withLostBytes(bytes: Uint8Array, wrong: Wrong): Uint8Array {
  const after: Record<number, number> = wrong === 'windows-1252' ? { 0xd8: 0xad, 0xd9: 0x81 } : { 0xd8: 0xad }
  return Uint8Array.from([...bytes].flatMap((byte, i) =>
    (after[byte] && i < bytes.length - 1 && !isSecond(bytes[i + 1]) ? [byte, after[byte]] : [byte])))
}
const isSecond = (byte = 0): boolean => byte >> 6 === 2 // 80 to BF: never the first byte of a letter in UTF-8

function asOldArabic(text: string): string | undefined {
  if (!/[À-×Ý-áã-ÿ]/.test(text)) return undefined // only Ø, Ù and â are the first bytes of UTF-8 again, with too much lost to repair it
  const bytes = bytesOf(text, 'windows-1252'), words = text.split(/[\u0000-\u0040]+/).filter(Boolean)
  const strange = words.every(word => !/[a-z]/i.test(word)) && words.some(word => word.length > 2)
  const better = bytes && strange ? new TextDecoder('windows-1256').decode(bytes) : ''
  return /^[\p{Script=Arabic}\p{N}\p{P}\p{M}\s\u0640]+$/u.test(better) ? better : undefined
}

type Wrong = 'windows-1252' | 'windows-1256'
const signsOf = (encoding: Wrong): string[] => [...new TextDecoder(encoding).decode(Uint8Array.from({ length: 256 }, (_, byte) => byte))]
const byteOf = {
  'windows-1252': new Map(signsOf('windows-1252').map((sign, byte) => [sign, byte])),
  'windows-1256': new Map(signsOf('windows-1256').map((sign, byte) => [sign, byte])),
}
/** The signs that a second byte becomes. Without any of them a text cannot be garbled UTF-8, and that is quick to see. */
const second = (encoding: Wrong): string => `[${signsOf(encoding).slice(0x80, 0xc0).join('')}]`
const SECOND = { 'windows-1252': new RegExp(second('windows-1252')), 'windows-1256': new RegExp(second('windows-1256')) }
/** Arabic letters begin with D8 or D9: a ط or ظ before such a sign. Only commas and quotes can stand there in a real text. */
const PAIRS = {
  'windows-1252': new RegExp('[ØÙ]' + second('windows-1252'), 'g'),
  'windows-1256': new RegExp('[طظ](?![،؛؟«»–—‘’“”])' + second('windows-1256'), 'g'),
}
const pairsIn = (text: string, wrong: Wrong): number => text.match(PAIRS[wrong])?.length ?? 0

/** The bytes behind a text that was read in this encoding, or nothing if it cannot come from there. */
function bytesOf(text: string, wrong: Wrong): Uint8Array | undefined {
  const bytes = Array.from(text, sign => byteOf[wrong].get(sign) ?? -1)
  return bytes.includes(-1) ? undefined : Uint8Array.from(bytes)
}
