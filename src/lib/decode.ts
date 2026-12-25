// Bytes -> text. Staff lists come in several encodings, and no file says which one it is.
import { hasArabic } from './text.ts'

export type Encoding = 'utf-8' | 'utf-16le' | 'utf-16be' | 'windows-1256' | 'iso-8859-6' | 'windows-1252'

/** other: the file can also be read in this encoding, and only somebody who knows the names can say which one is right. */
export function decode(bytes: Uint8Array): { text: string; encoding: Encoding; other?: Encoding } {
  const encoding = encodingOf(bytes), text = new TextDecoder(encoding).decode(bytes) // the decoder also drops the mark at the start
  if (encoding !== 'windows-1256') return { text, encoding }
  const iso = new TextDecoder('iso-8859-6').decode(bytes), here = strangeWords(text), there = strangeWords(iso)
  return there < here ? { text: iso, encoding: 'iso-8859-6', other: encoding } : { text, encoding, ...(there === here && iso !== text && { other: 'iso-8859-6' }) }
}

/** The two old encodings for Arabic share half of their letters. Read the wrong way, an Arabic word gets French letters, empty signs, or vowel marks that nobody writes in a list. */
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
  try { new TextDecoder('utf-8', { fatal: true }).decode(bytes); return true } catch { return false }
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
 * Repairs names that another program had already opened with the wrong encoding:
 * "Ù‡Ø¯Ù‰" and "åÏì" are both هدى. Returns undefined when there is nothing to repair for certain.
 */
export function mend(text: string): string | undefined {
  if (hasArabic(text) || !/[^\u0000-\u007F]{2}/.test(text)) return undefined
  const bytes = bytesOf(text)
  if (!bytes) return undefined
  if (isUtf8(bytes)) {
    const better = new TextDecoder().decode(bytes)
    return hasArabic(better) ? better : undefined
  }
  const words = text.split(/[\u0000-\u0040]+/).filter(Boolean)
  const strange = words.every(word => !/[a-z]/i.test(word)) && words.some(word => word.length > 2)
  const better = new TextDecoder('windows-1256').decode(bytes)
  return strange && /^[\p{Script=Arabic}\p{N}\p{P}\p{M}\s\u0640]+$/u.test(better) ? better : undefined
}

let byteOf: Map<string, number> | undefined
/** The bytes behind a text that was read as windows-1252, or nothing if it cannot come from there. */
function bytesOf(text: string): Uint8Array | undefined {
  byteOf ??= new Map([...new TextDecoder('windows-1252').decode(Uint8Array.from({ length: 256 }, (_, i) => i))].map((sign, i) => [sign, i]))
  const bytes = [...text].map(sign => byteOf!.get(sign) ?? -1)
  return bytes.includes(-1) ? undefined : Uint8Array.from(bytes)
}
