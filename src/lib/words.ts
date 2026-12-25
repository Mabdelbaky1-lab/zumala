// Every text that is printed on a card, a greeting, a certificate or the poster. An office can change each of them.
// Right for men and women without an extra column: nouns instead of verbs about the person, and «أنتم» for the reader.
// None of them is the official slogan of a National Day: a test knows those, and the list needs a look every year.
import type { Phrases } from './design.ts'
import { together, type Occasion } from './occasions.ts'
import { clean, type Both, type Lang } from './text.ts'

/** The English says what an English card would say; it is not a translation. second: another way to say it, a little warmer. */
type Words = { greeting: Both; wish: Both }
export const DAYS: Record<Occasion, Words & { name: Both; second: Words; colour: string; spark: string }> = {
  ramadan: {
    name: { ar: 'رمضان', en: 'Ramadan' }, colour: '#3c3f8f', spark: '#f2b65c',
    greeting: { ar: 'مبارك عليكم الشهر', en: 'Ramadan Mubarak' },
    wish: { ar: 'كل عام وأنتم بخير، أعاننا الله وإياكم على صيامه وقيامه', en: 'Wishing you and your family a blessed month' },
    second: {
      greeting: { ar: 'رمضان كريم', en: 'Ramadan Kareem' },
      wish: { ar: 'تقبّل الله صيامكم وقيامكم، وكل عام وأنتم بخير', en: 'May your fasts and prayers be accepted' },
    },
  },
  fitr: {
    name: { ar: 'عيد الفطر', en: 'Eid al-Fitr' }, colour: '#7a3b6b', spark: '#f59a6b',
    greeting: { ar: 'عيدكم مبارك', en: 'Eid Mubarak' },
    wish: { ar: 'كل عام وأنتم بخير، وتقبّل الله منّا ومنكم صالح الأعمال', en: 'Wishing you and your family a joyful Eid al-Fitr' },
    second: {
      greeting: { ar: 'عيد فطر مبارك', en: 'Happy Eid al-Fitr' },
      wish: { ar: 'عساكم من عوّاده، وكل عام وأنتم بخير', en: 'May you see many more, in good health' },
    },
  },
  adha: {
    name: { ar: 'عيد الأضحى', en: 'Eid al-Adha' }, colour: '#8a4630', spark: '#f0b04f',
    greeting: { ar: 'أضحى مبارك', en: 'Eid al-Adha Mubarak' },
    wish: { ar: 'كل عام وأنتم بخير، وتقبّل الله حجّ الحجاج وصالح أعمالكم', en: 'Wishing you and your family peace and joy this Eid' },
    second: {
      greeting: { ar: 'عيدكم مبارك', en: 'Eid Mubarak' },
      wish: { ar: 'عساكم من عوّاده، وكل عام وأنتم بخير', en: 'May you see many more, in good health' },
    },
  },
  national: {
    name: { ar: 'اليوم الوطني', en: 'National Day' }, colour: '#1f6b4a', spark: '#f2b84b',
    greeting: { ar: 'كل عام ووطننا بخير', en: 'Happy National Day' },
    wish: {
      ar: 'نهنّئكم باليوم الوطني السعودي، أدام الله على بلادنا الأمن والرخاء',
      en: '23 September. To our country and everyone who calls it home',
    },
    second: {
      greeting: { ar: 'اليوم الوطني السعودي', en: 'Happy National Day' },
      wish: { ar: 'فخورون بما بنيناه معًا، ومتفائلون بما هو قادم', en: 'Proud of what we have built, hopeful for what comes next' },
    },
  },
  founding: {
    name: { ar: 'يوم التأسيس', en: 'Founding Day' }, colour: '#a8552f', spark: '#f3c06a',
    greeting: { ar: 'يوم التأسيس', en: 'Founding Day' },
    wish: { ar: 'ثلاثة قرون من الجذور الراسخة، وكل عام ووطننا بخير', en: '22 February. Three centuries of deep roots' },
    second: {
      greeting: { ar: 'كل عام ووطننا بخير', en: 'Happy Founding Day' },
      wish: { ar: 'نستذكر تاريخًا نعتزّ به، بدأ عام 1727م', en: 'Remembering a history we are proud of, since 1727' },
    },
  },
}
export function greetingWords(day: Occasion, second = false): Phrases {
  const { greeting, wish } = second ? DAYS[day].second : DAYS[day]
  return { greetingAr: greeting.ar, greetingEn: greeting.en, wishAr: wish.ar, wishEn: wish.en }
}

/** On the back of a card: the question, and the line above the name and the address of the office. */
export const FOUND = {
  foundAr: 'وجدت هذه البطاقة؟',
  pleaseAr: 'نرجو إعادتها إلى',
  foundEn: 'Found this card?',
  pleaseEn: 'Please return it to',
} satisfies Phrases
/** On the poster with the bands of the whole team. */
export const CLOTH = {
  headingAr: 'نسيج واحد',
  wishAr: 'كل صف اسم من أسمائنا',
  headingEn: 'One cloth',
  wishEn: 'Every row is one of our names',
} satisfies Phrases

/** What goes into the lines of a certificate. It comes from the office and one small form, and is the same for everyone who gets one. */
export type Facts = Partial<Record<'office' | 'reason' | 'course' | 'place' | 'date' | 'hours', string>>
export type Certificate = 'thanks' | 'attended' | 'finished'
type CertificateWords = { heading: string; before: string; after: string }
/**
 * «إدارة» does the talking in Arabic: with it the verb is right for an office of any name. The person stands after a noun,
 * never after a verb, so nobody has to be asked for man or woman.
 */
// What stands in [ ] is only said when somebody filled in its fact. Without the course nobody can write the sentence, so it
// shows «…» until then.
export const CERTIFICATE_WORDS: Record<Certificate, Record<Lang, CertificateWords>> = {
  thanks: {
    ar: {
      heading: 'شهادة شكر وتقدير',
      before: 'تتقدّم إدارة {office} بخالص الشكر والتقدير إلى',
      after: 'على الجهد المخلص والعطاء المتميّز[ في {reason}]، مع أطيب التمنيات بدوام التوفيق والنجاح.',
    },
    en: {
      heading: 'With thanks',
      before: '{office} thanks',
      after: 'for the care and hard work[ given to {reason}]. It made a difference.',
    },
  },
  attended: {
    ar: {
      heading: 'شهادة حضور',
      before: 'تشهد إدارة {office} بحضور',
      after: 'دورة «{course}»[ المنعقدة في {place}] بتاريخ {date}[، ومدتها {hours}].',
    },
    en: {
      heading: 'Certificate of attendance',
      before: '{office} confirms that',
      after: 'attended the course “{course}”[ in {place}] on {date}.[ It lasted {hours}.]',
    },
  },
  finished: {
    ar: {
      heading: 'شهادة إتمام دورة',
      before: 'تشهد إدارة {office} بإتمام',
      after: 'دورة «{course}» بنجاح بتاريخ {date}[، بعد {hours} من التدريب].',
    },
    en: {
      heading: 'Certificate of completion',
      before: '{office} confirms that',
      after: 'successfully completed the course “{course}” on {date}[, after {hours} of training].',
    },
  },
}

/** A fact without hidden signs. The no-break spaces stay: they keep a date on one line, see written(). */
const tidy = (fact = ''): string => fact.split('\u00A0').map(clean).join('\u00A0')
/** The texts in one language. Filled in one pass, so a typed "{date}" stays what it is: typed text. */
export function certificate(kind: Certificate, lang: Lang, facts: Facts): CertificateWords {
  const said = (text: string) =>
    text.replace(/\[([^\]]*?\{(\w+)\}[^\]]*)\]/g, (_, part: string, fact: keyof Facts) => (tidy(facts[fact]) ? part : ''))
  const put = (text: string) => said(text).replace(/\{(\w+)\}/g, (_, fact: keyof Facts) => tidy(facts[fact]) || '…')
  const { heading, before, after } = CERTIFICATE_WORDS[kind][lang]
  return { heading, before: put(before), after: put(after) }
}
/** The texts in both languages, the way a design takes them. */
export function certificateWords(kind: Certificate, facts: Record<Lang, Facts>): Phrases {
  const ar = certificate(kind, 'ar', facts.ar), en = certificate(kind, 'en', facts.en)
  return { headingAr: ar.heading, beforeAr: ar.before, afterAr: ar.after, headingEn: en.heading, beforeEn: en.before, afterEn: en.after }
}

/**
 * Hours the way they are said. Arabic has a form for one, two, three to ten, and from eleven on; "two" also changes after a
 * preposition such as «بعد». A half is said after them: «ساعتان ونصف».
 */
export function hours(n: number, lang: Lang, after = false): string {
  if (lang === 'en') return together(n === 1 ? 'one hour' : n === 0.5 ? 'half an hour' : `${n} hours`)
  if (n === 0.5) return together('نصف ساعة')
  if (n % 1 === 0.5) return together(`${n === 1.5 ? 'ساعة' : hours(n - 0.5, lang, after)} ونصف`)
  const last = n % 100
  return together(n === 1 ? 'ساعة واحدة' : n === 2 ? (after ? 'ساعتين' : 'ساعتان') : last >= 3 && last <= 10 ? `${n} ساعات` : `${n} ساعة`)
}
