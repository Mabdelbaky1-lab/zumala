// Every mistake of one person that the design knows: a small list that has it, and what the page says about it. The words stand here once
// more, letter by letter, so that a row or a box that says something else is noticed.
import { FIRST_VIEW, createStore } from '../../../src/app/store.ts'
import type { Code, Field, Person, Pictures, Problem } from '../../../src/lib/index.ts'
import { SAMPLE_PEOPLE } from '../../files/thirty.ts'
import { SAMPLE } from '../sample.ts'
import { usual } from '../../lib/kit.ts'

type Words = readonly [en: string, ar: string]
export type Mistake = {
  code: Code
  /** Spoils a list of eight people that has no mistake. */
  spoil: (people: Person[]) => void
  /** Whose row it is. */
  person: string
  field: Field
  isQuestion?: true
  note: Words
  title: Words
  help?: Words
  /** The fields of the box, each as "person field", with what stands in them at the start. */
  fields: Record<string, string>
  main?: Words
  take?: Words
  /** The value that this button puts in. */
  fix?: string
  keep?: Words
  question?: Words
}

/** Eight people without a mistake. */
export const office = (): Person[] => [...SAMPLE_PEOPLE.slice(0, 6), ...SAMPLE_PEOPLE.slice(12, 14)].map(({ nameAr, nameEn }, i) => ({
  id: `p${i + 1}`,
  nameAr,
  nameEn,
  titleAr: 'محاسب',
  titleEn: 'Accountant',
  number: `010${i + 1}`,
  mobile: `+966 00 123 450${i}`,
  email: `${nameEn!.split(' ')[0]!.toLowerCase()}@example.com`,
  photo: `p${i + 1}.jpg`,
}))

const SIZES: Record<string, { w: number; h: number }> = { 'small.jpg': { w: 118, h: 148 } }
/** The mistakes of a list, found the way the page finds them: with its looks and with the size of every photo. */
export function problemsOf(people: Person[], sample = true): readonly Problem[] {
  const names = people.flatMap(({ photo }) => (photo && photo !== 'gone.jpg' ? [photo] : []))
  const pictures = new Map(names.map(name => [name, SIZES[name] ?? { w: 480, h: 600 }]))
  const kit = { ...usual, picture: (name: string) => (name === 'logo' ? { w: 640, h: 400 } : pictures.get(name)) }
  const view = { lang: 'en' as const, ...FIRST_VIEW }
  return createStore({ doc: { ...SAMPLE, people, sample }, view, pictures: pictures as unknown as Pictures }, kit).problems()
}

const RIGHT: Words = ['It is right as it is', 'صحيح كما هو']
const NUMBER_RIGHT: Words = ['It is right as it is', 'الرقم صحيح كما هو']
const MAIL_RIGHT: Words = ['It is right as it is', 'البريد صحيح كما هو']
const EMPTY: Words = ['Leave it empty', 'تركه فارغًا']
const NOT_GUESSED: Words = [
  'Write it the way the person writes it. Names are never guessed here.', 'اكتبه كما يكتبه صاحبه، فالأسماء هنا لا تُخمَّن.',
]
const MOBILE_WRONG: Words = [
  'Hello Reem, which mobile number should be in your e-mail signature? The one we have looks wrong. Thank you.',
  'مرحبًا ريم، نرجو إرسال رقم الجوال المطلوب في توقيع بريدك، فالرقم المسجل عندنا فيه خطأ. شكرًا لك.',
]
const MAIL_WRONG: Words = [
  'Hello Maha, which e-mail address should be in your signature? The one we have looks wrong. Thank you.',
  'مرحبًا مها، نرجو إرسال عنوان البريد المطلوب في توقيعك، فالعنوان المسجل عندنا يبدو خاطئًا. شكرًا لك.',
]
const LOOKS_LIKE: Words = ['It should look like name@example.com.', 'مثال على الشكل الصحيح: name@example.com']
const NO_PHOTO: Words = ['Make the card without a photo', 'بطاقة بلا صورة']
const LONG_TITLE = 'Senior Assistant to the Deputy Head of Maintenance and Repair of Shade Structures in the Eastern Region'
const CHOOSE: Words = ['Choose a photo', 'اختيار صورة']

export const MISTAKES: Mistake[] = [
  {
    code: 'photo.missing', spoil: p => { delete p[6]!.photo }, person: 'p7', field: 'photo',
    note: ['No photo', 'بلا صورة'],
    title: ['There is no photo yet.', 'لا توجد صورة بعد.'],
    help: ['The card looks finished without one too.', 'البطاقة تبدو مكتملة حتى بلا صورة.'],
    fields: {}, main: CHOOSE, keep: NO_PHOTO,
    question: [
      'Hello Nada, please send me a photo of yourself for your staff card. A clear one from the front is enough. Thank you.',
      'مرحبًا ندى، نرجو إرسال صورة شخصية لبطاقتك في الشركة، ويكفي أن تكون واضحة ومن الأمام. شكرًا لك.',
    ],
  },
  {
    code: 'photo.small', spoil: p => { p[6]!.photo = 'small.jpg' }, person: 'p7', field: 'photo',
    note: ['Photo too small', 'الصورة صغيرة'],
    title: ['This photo is too small for print.', 'هذه الصورة صغيرة على الطباعة.'],
    help: [
      'It has 118 × 148 pixels. This card needs at least 260 × 280.',
      'مقاسها 118 × 148 بكسل، وهذه البطاقة تحتاج إلى 260 × 280 على الأقل.',
    ],
    fields: {}, main: ['Choose a larger photo', 'اختيار صورة أكبر'], keep: ['Print it like this', 'طباعتها كما هي'],
    question: [
      'Hello Nada, please send me a larger photo of yourself for your staff card. The one we have is too small for print. Thank you.',
      'مرحبًا ندى، نرجو إرسال صورة شخصية أكبر لبطاقتك في الشركة، فالصورة التي عندنا صغيرة على الطباعة. شكرًا لك.',
    ],
  },
  {
    code: 'photo.unknown', spoil: p => { p[6]!.photo = 'gone.jpg' }, person: 'p7', field: 'photo',
    note: ['Photo not found', 'الصورة غير موجودة'],
    title: ['The list names a photo that has not been added.', 'القائمة تذكر ملف صورة لم يُضف بعد.'],
    help: ['Drop the folder with the photos here.', 'اسحب مجلد الصور إلى هنا.'],
    fields: {}, main: CHOOSE, keep: NO_PHOTO,
  },
  {
    code: 'name.ar.missing', spoil: p => { delete p[2]!.nameAr; delete p[2]!.titleAr }, person: 'p3', field: 'nameAr',
    note: ['No Arabic name', 'بلا اسم عربي'],
    title: ['The Arabic name is missing.', 'الاسم العربي ناقص.'], help: NOT_GUESSED,
    fields: { 'p3 nameAr': '', 'p3 titleAr': '' }, keep: ['Use English only', 'الاكتفاء بالإنجليزية'],
    question: [
      'Hello Majed, how do you write your name in Arabic? We need it for your staff card. Thank you.',
      'مرحبًا Majed، نرجو إرسال اسمك مكتوبًا بالعربية لنضعه على بطاقتك في الشركة. شكرًا لك.',
    ],
  },
  {
    code: 'name.en.missing', spoil: p => { delete p[2]!.nameEn }, person: 'p3', field: 'nameEn',
    note: ['No English name', 'بلا اسم إنجليزي'],
    title: ['The English name is missing.', 'الاسم الإنجليزي ناقص.'], help: NOT_GUESSED,
    fields: { 'p3 nameEn': '', 'p3 titleEn': 'Accountant' }, keep: ['Use Arabic only', 'الاكتفاء بالعربية'],
    question: [
      'Hello ماجد, how do you write your name in English? We need it for your staff card. Thank you.',
      'مرحبًا ماجد، نرجو إرسال اسمك مكتوبًا بالإنجليزية لنضعه على بطاقتك في الشركة. شكرًا لك.',
    ],
  },
  {
    code: 'name.ar.letters', spoil: p => { p[2]!.nameAr = 'Majed' }, person: 'p3', field: 'nameAr',
    note: ['Not in Arabic letters', 'ليس بأحرف عربية'],
    title: ['The place for the Arabic name has no Arabic letters in it.', 'مكان الاسم بالعربية ليست فيه أحرف عربية.'],
    fields: { 'p3 nameAr': 'Majed' }, keep: RIGHT,
  },
  {
    code: 'name.en.letters', spoil: p => { p[2]!.nameEn = 'ماجد' }, person: 'p3', field: 'nameEn',
    note: ['Not in English letters', 'ليس بأحرف إنجليزية'],
    title: ['The place for the English name has Arabic letters in it.', 'مكان الاسم بالإنجليزية فيه أحرف عربية.'],
    fields: { 'p3 nameEn': 'ماجد' }, keep: RIGHT,
  },
  {
    code: 'name.en.form', spoil: p => { p[1]!.nameEn = 'HUDA AL-WARRAQ' }, person: 'p2', field: 'nameEn', isQuestion: true,
    note: ['All in capitals', 'كله بأحرف كبيرة'],
    title: ['The English name is all in capital letters.', 'الاسم الإنجليزي مكتوب كله بأحرف كبيرة.'],
    fields: { 'p2 nameEn': 'HUDA AL-WARRAQ' },
    take: ['Use Huda Al-Warraq', 'استخدام Huda Al-Warraq'], fix: 'Huda Al-Warraq', keep: RIGHT,
  },
  {
    code: 'name.en.form', spoil: p => { p[1]!.nameEn = 'huda al-warraq' }, person: 'p2', field: 'nameEn', isQuestion: true,
    note: ['All in small letters', 'كله بأحرف صغيرة'],
    title: ['The English name is all in small letters.', 'الاسم الإنجليزي مكتوب كله بأحرف صغيرة.'],
    fields: { 'p2 nameEn': 'huda al-warraq' },
    take: ['Use Huda Al-Warraq', 'استخدام Huda Al-Warraq'], fix: 'Huda Al-Warraq', keep: RIGHT,
  },
  {
    code: 'name.en.form', spoil: p => { p[1]!.nameEn = 'Al-Warraq, Huda' }, person: 'p2', field: 'nameEn', isQuestion: true,
    note: ['Family name first', 'العائلة قبل الاسم'],
    title: ['The family name stands before the first name.', 'اسم العائلة مكتوب قبل الاسم الأول.'],
    fields: { 'p2 nameEn': 'Al-Warraq, Huda' },
    take: ['Use Huda Al-Warraq', 'استخدام Huda Al-Warraq'], fix: 'Huda Al-Warraq', keep: RIGHT,
  },
  {
    code: 'name.lost', spoil: p => { p[2]!.nameAr = '???? ???????' }, person: 'p3', field: 'nameAr',
    note: ['Letters are lost', 'ضاعت الأحرف'],
    title: ['The letters of this name were lost when the file was saved.', 'ضاعت أحرف الاسم حين حُفظ الملف.'],
    help: [
      'Type the name again, or save the list as .xlsx and open it once more.',
      'اكتب الاسم من جديد، أو احفظ القائمة بصيغة .xlsx وافتحها مرة أخرى.',
    ],
    fields: { 'p3 nameAr': '' }, // nothing of it can be used, so nobody has to rub it out first
  },
  {
    code: 'name.long', person: 'p5', field: 'nameAr',
    spoil: p => {
      p[4]!.nameEn = 'Eng. Abdulrahman bin Abdulaziz bin Abdulmohsen Al-Sharabati'
      p[4]!.nameAr = 'المهندس عبدالرحمن بن عبدالعزيز بن عبدالمحسن الشرباتي'
    },
    note: ['Name too long', 'الاسم طويل'],
    title: ['This name is too long for the card.', 'هذا الاسم أطول من مكانه على البطاقة.'],
    help: [
      'Use a shorter form on the card and the greeting. The signature keeps the full name.',
      'استخدم صيغة أقصر على البطاقة والتهنئة، ويبقى الاسم الكامل في التوقيع.',
    ],
    fields: { 'p5 short nameEn': 'Eng. Abdulrahman Al-Sharabati', 'p5 short nameAr': 'المهندس عبدالرحمن الشرباتي' },
    keep: ['Leave it in small letters', 'إبقاؤه بخط صغير'],
  },
  {
    code: 'text.long', person: 'p5', field: 'titleEn',
    spoil: p => { p[4]!.titleEn = LONG_TITLE },
    note: ['Too long for its place', 'أطول من مكانه'],
    title: [
      'Job title in English: this text only fits in letters that are too small to read.',
      'لا يتسع المكان لهذا النص (المسمى الوظيفي بالإنجليزية) إلا بخط صغير تصعب قراءته.',
    ],
    fields: { 'p5 titleEn': LONG_TITLE },
    keep: RIGHT,
  },
  {
    code: 'number.twice', spoil: p => { p[4]!.number = '0101' }, person: 'p1', field: 'number',
    note: ['Staff number used twice', 'الرقم الوظيفي مكرر'],
    title: ['Two people have the staff number 0101.', 'الرقم الوظيفي 0101 عند موظفين اثنين.'],
    help: ['Correct the one that is wrong.', 'صحّح الرقم الخطأ منهما.'],
    fields: { 'p1 number': '0101', 'p5 number': '0101' }, keep: ['Both are right', 'كلاهما صحيح'],
  },
  {
    code: 'number.missing', spoil: p => { delete p[4]!.number }, person: 'p5', field: 'number',
    note: ['No staff number', 'بلا رقم وظيفي'],
    title: ['The others have a staff number, this row has none.', 'لدى الآخرين رقم وظيفي، وهذا الصف بلا رقم.'],
    fields: { 'p5 number': '' }, keep: EMPTY,
  },
  {
    code: 'phone.short', spoil: p => { p[3]!.mobile = '+966 00 123 456' }, person: 'p4', field: 'mobile',
    note: ['One digit short', 'الجوال ينقصه رقم'],
    title: ['This mobile number is one digit short.', 'رقم الجوال هذا ينقصه رقم.'],
    help: ['A Saudi mobile number has 9 digits after +966. This one has 8.', 'بعد +966 تأتي 9 أرقام، وهنا 8 فقط.'],
    fields: { 'p4 mobile': '+966 00 123 456' }, keep: NUMBER_RIGHT,
    question: [
      'Hello Reem, which mobile number should be in your e-mail signature? The one we have is one digit short. Thank you.',
      'مرحبًا ريم، نرجو إرسال رقم الجوال المطلوب في توقيع بريدك، فالرقم المسجل عندنا ينقصه رقم. شكرًا لك.',
    ],
  },
  {
    code: 'phone.short', spoil: p => { p[3]!.mobile = '+966 00 123 45' }, person: 'p4', field: 'mobile',
    note: ['2 digits short', 'الجوال ينقصه رقمان'],
    title: ['This mobile number is 2 digits short.', 'رقم الجوال هذا ينقصه رقمان.'],
    help: ['A Saudi mobile number has 9 digits after +966. This one has 7.', 'بعد +966 تأتي 9 أرقام، وهنا 7 فقط.'],
    fields: { 'p4 mobile': '+966 00 123 45' }, keep: NUMBER_RIGHT,
    question: [
      'Hello Reem, which mobile number should be in your e-mail signature? The one we have is 2 digits short. Thank you.',
      'مرحبًا ريم، نرجو إرسال رقم الجوال المطلوب في توقيع بريدك، فالرقم المسجل عندنا ينقصه رقمان. شكرًا لك.',
    ],
  },
  {
    code: 'phone.long', spoil: p => { p[3]!.mobile = '+966 00 123 45678' }, person: 'p4', field: 'mobile',
    note: ['One digit too many', 'في الجوال رقم زائد'],
    title: ['This mobile number has one digit too many.', 'في رقم الجوال هذا رقم زائد.'],
    help: ['A Saudi mobile number has 9 digits after +966. This one has 10.', 'بعد +966 تأتي 9 أرقام، وهنا 10.'],
    fields: { 'p4 mobile': '+966 00 123 45678' }, keep: NUMBER_RIGHT, question: MOBILE_WRONG,
  },
  {
    code: 'phone.letter', spoil: p => { p[3]!.mobile = '05220O0967' }, person: 'p4', field: 'mobile',
    note: ['Letter in the number', 'في الجوال حرف'],
    title: ['There is a letter in this mobile number.', 'في رقم الجوال هذا حرف.'],
    fields: { 'p4 mobile': '05220O0967' },
    take: ['Use 0522000967', 'استخدام 0522000967'], fix: '0522000967', keep: NUMBER_RIGHT, question: MOBILE_WRONG,
  },
  {
    code: 'phone.damaged', spoil: p => { p[3]!.mobile = '9.66E+11' }, person: 'p4', field: 'mobile',
    note: ['Cut short by Excel', 'اختصره إكسل'],
    title: ['Excel shortened this number and the rest of it is gone.', 'اختصر إكسل هذا الرقم وضاعت بقيته.'],
    help: [
      'Make the column wider in Excel and copy the list again, or open the .xlsx file itself here.',
      'وسّع العمود في إكسل وانسخ القائمة من جديد، أو افتح ملف .xlsx نفسه هنا.',
    ],
    fields: { 'p4 mobile': '' }, question: MOBILE_WRONG,
  },
  {
    code: 'phone.missing', spoil: p => { delete p[3]!.mobile }, person: 'p4', field: 'mobile',
    note: ['No mobile number', 'بلا رقم جوال'],
    title: ['Most people have a mobile number, this row has none.', 'لدى معظم الموظفين رقم جوال، وهذا الصف بلا رقم.'],
    fields: { 'p4 mobile': '' }, keep: EMPTY,
    question: [
      'Hello Reem, which mobile number should be in your e-mail signature? Thank you.',
      'مرحبًا ريم، نرجو إرسال رقم الجوال المطلوب في توقيع بريدك. شكرًا لك.',
    ],
  },
  {
    code: 'email.broken', spoil: p => { p[5]!.email = 'maha.example.com' }, person: 'p6', field: 'email',
    note: ['E-mail looks wrong', 'البريد يبدو خاطئًا'],
    title: ['There is no @ in this e-mail address.', 'لا توجد علامة @ في هذا البريد.'], help: LOOKS_LIKE,
    fields: { 'p6 email': 'maha.example.com' }, keep: MAIL_RIGHT, question: MAIL_WRONG,
  },
  {
    code: 'email.broken', spoil: p => { p[5]!.email = 'maha al@example.com' }, person: 'p6', field: 'email',
    note: ['E-mail looks wrong', 'البريد يبدو خاطئًا'],
    title: ['There is a space in this e-mail address.', 'في هذا البريد مسافة زائدة.'], help: LOOKS_LIKE,
    fields: { 'p6 email': 'maha al@example.com' }, keep: MAIL_RIGHT, question: MAIL_WRONG,
    take: ['Use mahaal@example.com', 'استخدام mahaal@example.com'], fix: 'mahaal@example.com',
  },
  {
    code: 'email.broken', spoil: p => { p[5]!.email = 'maha@example' }, person: 'p6', field: 'email',
    note: ['E-mail looks wrong', 'البريد يبدو خاطئًا'],
    title: ['This is not a complete e-mail address.', 'عنوان البريد هذا غير مكتمل.'], help: LOOKS_LIKE,
    fields: { 'p6 email': 'maha@example' }, keep: MAIL_RIGHT, question: MAIL_WRONG,
  },
  {
    code: 'email.domain', spoil: p => { p[5]!.email = 'maha@exmaple.com' }, person: 'p6', field: 'email',
    note: ['E-mail looks wrong', 'البريد يبدو خاطئًا'],
    title: ['This e-mail address ends differently from the others.', 'نهاية هذا البريد تختلف عن بريد بقية الزملاء.'],
    help: [
      'It ends in exmaple.com. The other 7 end in example.com.',
      'ينتهي بـ exmaple.com، وبقية العناوين (7) تنتهي بـ example.com.',
    ],
    fields: { 'p6 email': 'maha@exmaple.com' },
    take: ['Use example.com', 'استخدام example.com'], fix: 'maha@example.com', keep: MAIL_RIGHT, question: MAIL_WRONG,
  },
  {
    code: 'email.missing', spoil: p => { delete p[5]!.email }, person: 'p6', field: 'email',
    note: ['No e-mail', 'بلا بريد'],
    title: ['Most people have an e-mail address, this row has none.', 'لدى معظم الموظفين بريد إلكتروني، وهذا الصف بلا بريد.'],
    fields: { 'p6 email': '' }, keep: EMPTY,
    question: [
      'Hello Maha, which e-mail address should be in your signature? Thank you.',
      'مرحبًا مها، نرجو إرسال عنوان البريد المطلوب في توقيعك. شكرًا لك.',
    ],
  },
  {
    code: 'title.missing', spoil: p => { delete p[6]!.titleAr }, person: 'p7', field: 'titleAr',
    note: ['No job title', 'بلا مسمى وظيفي'],
    title: ['The Arabic job title is missing.', 'المسمى العربي ناقص.'],
    help: ['Most people have one.', 'لدى معظم الموظفين مسمى وظيفي.'],
    fields: { 'p7 titleAr': '' }, keep: EMPTY,
    question: [
      'Hello Nada, what is your job title in Arabic? We need it for your staff card. Thank you.',
      'مرحبًا ندى، نرجو إرسال مسماك الوظيفي بالعربية لنضعه على بطاقتك في الشركة. شكرًا لك.',
    ],
  },
  {
    code: 'title.missing', spoil: p => { delete p[6]!.titleEn }, person: 'p7', field: 'titleEn',
    note: ['No job title', 'بلا مسمى وظيفي'],
    title: ['The English job title is missing.', 'المسمى الإنجليزي ناقص.'],
    help: ['Most people have one.', 'لدى معظم الموظفين مسمى وظيفي.'],
    fields: { 'p7 titleEn': '' }, keep: EMPTY,
    question: [
      'Hello Nada, what is your job title in English? We need it for your staff card. Thank you.',
      'مرحبًا ندى، نرجو إرسال مسماك الوظيفي بالإنجليزية لنضعه على بطاقتك في الشركة. شكرًا لك.',
    ],
  },
  {
    code: 'number.zero', spoil: p => { p[4]!.number = '105' }, person: 'p5', field: 'number', isQuestion: true,
    note: ['Zero missing?', 'ينقصه صفر؟'],
    title: [
      'The other numbers are longer. Excel may have taken the zero away.',
      'بقية الأرقام أطول. ربما حذف إكسل الصفر من البداية.',
    ],
    fields: { 'p5 number': '105' }, take: ['Use 0105', 'استخدام 0105'], fix: '0105', keep: RIGHT,
  },
  {
    code: 'person.twice', spoil: p => { p.push({ ...p[1]!, id: 'p9' }) }, person: 'p2', field: 'nameAr',
    note: ['In the list twice', 'مكرر في القائمة'],
    title: ['The same person is in the list more than once: Huda Al-Warraq.', 'الشخص نفسه مكتوب أكثر من مرة: هدى الوراق.'],
    help: ['Remove the extra row.', 'احذف الصف الزائد.'],
    fields: {}, main: ['Remove the second one', 'حذف الثاني'], keep: ['They are two people', 'هما موظفان مختلفان'],
  },
  {
    code: 'mobile.twice', spoil: p => { p[5]!.mobile = '0522000967'; p[0]!.mobile = '+966 52 200 0967' },
    person: 'p1', field: 'mobile', isQuestion: true,
    note: ['Mobile used twice', 'الجوال مكرر'],
    title: ['Maha Al-Nahhas has the same mobile number. Is that right?', 'رقم الجوال نفسه لدى مها النحاس. هل هذا مقصود؟'],
    fields: { 'p1 mobile': '+966 52 200 0967' }, keep: RIGHT,
  },
  {
    code: 'email.twice', spoil: p => { p[5]!.email = p[0]!.email! }, person: 'p6', field: 'email', isQuestion: true,
    note: ['E-mail used twice', 'البريد مكرر'],
    title: ['Waleed Al-Saffar has the same e-mail address. Is that right?', 'عنوان البريد نفسه لدى وليد الصفار. هل هذا مقصود؟'],
    fields: { 'p6 email': 'waleed@example.com' }, keep: RIGHT,
  },
]

/** An example number is only a mistake in a list of one's own, so it needs a list whose other numbers are none. */
export const EXAMPLE: Mistake = {
  code: 'phone.example', person: 'p4', field: 'mobile',
  spoil: p => {
    p.forEach((person, i) => { person.mobile = `052200010${i}` })
    p[3]!.mobile = '+966 00 123 4503'
  },
  note: ['Example number', 'رقم للتجربة'],
  title: ['This is an example number. Nobody can be reached on it.', 'هذا رقم للتجربة، ولا يصل إلى أحد.'],
  help: ['After +966 a real number never begins with 0.', 'بعد +966 لا يبدأ أي رقم حقيقي بالصفر.'],
  fields: { 'p4 mobile': '+966 00 123 4503' }, keep: NUMBER_RIGHT, question: MOBILE_WRONG,
}

/** Marks that only say in which direction something is read, and spaces that do not break, are not words. */
export const plain = (text: string): string => text.replace(/[\u200E\u200F\u202A\u202C\u2066-\u2069]/g, '').replaceAll('\u00a0', ' ')
/** The list with this mistake, the mistake itself as the page finds it, and nothing else that is wrong. */
export function spoilt({ code, spoil, person, field }: Mistake): { people: Person[]; problems: readonly Problem[]; problem: Problem } {
  const people = office()
  spoil(people)
  const problems = problemsOf(people, code !== 'phone.example')
  return { people, problems, problem: problems.find(one => one.code === code && one.person === person && one.field === field)! }
}
