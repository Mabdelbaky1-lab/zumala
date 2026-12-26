// What a certificate wants to know. Each kind has its own sentences, so each one asks for something else.
import type { Certificate, Facts, Lang, Settings } from '../../lib/index.ts'

/** What the office types. The name of the company and the date come by themselves. */
export type Fact = Exclude<keyof Facts, 'office' | 'date'>
/** needed: no sentence can do without it. Of everything else its half of the sentence is left out. */
export type Asked = { fact: Fact; needed: boolean }

const FACTS: Record<Certificate, Fact[]> = {
  thanks: ['reason'], attended: ['course', 'place', 'hours'], finished: ['course', 'hours'],
}
export const askedFor = (kind: Certificate): Asked[] => FACTS[kind].map(fact => ({ fact, needed: fact === 'course' }))

/** The settings with this fact. Without a language it holds for both, as a number does. */
export function withFact(settings: Settings, fact: Fact, text: string, lang?: Lang): Settings {
  const { certificate } = settings, { ar, en } = certificate.facts, typed = { [fact]: text || undefined }
  const facts = { ar: lang === 'en' ? ar : { ...ar, ...typed }, en: lang === 'ar' ? en : { ...en, ...typed } }
  return { ...settings, certificate: { ...certificate, facts } }
}

/**
 * The number in what somebody types for the hours: digits of any keyboard, and a point for an hour and a half, which may be typed
 * as an Arabic comma. The sentence around it says "hours" by itself.
 */
export function hoursIn(typed: string): string {
  const [whole = '', ...rest] = typed.replace(/[,\u060C\u066B]/g, '.').replace(/[^\p{Nd}.]/gu, '').split('.')
  return rest.length ? `${whole || 0}.${rest.join('')}` : whole
}
