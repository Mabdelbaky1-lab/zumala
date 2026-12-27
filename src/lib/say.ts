// Every sentence of the library, in Arabic and in English. No other file speaks to a person. The words that are printed on the
// pieces are in words.ts.
import type { Code, Problem } from './checks.ts'
import type { Kind, Part } from './design.ts'
import type { ListTrouble } from './list-error.ts'
import type { Coming, Occasion } from './occasions.ts'
import type { LeftOut } from './people.ts'
import { FIELDS, firstNameOf, nameOf, type Field, type Person } from './person.ts'
import type { Changed } from './staff.ts'
import { PLANS } from './phone.ts'
import type { Both, Lang } from './text.ts'
import { DAYS } from './words.ts'

const both = (ar: string, en: string): Both => ({ ar, en })
/**
 * Arabic counts in its own way: one, two, 3 to 10, 11 to 99, and hundreds, which lose the ending. The last two digits decide:
 * 103 is said like 3. # is the number.
 */
const count = (n: number, one: string, two: string, few: string, many: string): string => {
  const last = n % 100
  return (n === 1 ? one : n === 2 ? two : last > 10 ? many : last > 2 ? few : many.replaceAll('ًا', '')).replace('#', String(n))
}
const digits = (n: number): string => (n === 1 ? 'one digit' : `${n} digits`)
const upper = (text: string): string => text[0]!.toUpperCase() + text.slice(1)

// ---- names of things

export const FIELD_NAMES: Record<Field | 'logo' | Kind, Both> = {
  nameAr: both('الاسم بالعربية', 'Name in Arabic'),
  nameEn: both('الاسم بالإنجليزية', 'Name in English'),
  titleAr: both('المسمى الوظيفي بالعربية', 'Job title in Arabic'),
  titleEn: both('المسمى الوظيفي بالإنجليزية', 'Job title in English'),
  deptAr: both('القسم بالعربية', 'Department in Arabic'),
  deptEn: both('القسم بالإنجليزية', 'Department in English'),
  number: both('الرقم الوظيفي', 'Staff number'),
  mobile: both('الجوال', 'Mobile'),
  phone: both('الهاتف', 'Phone'),
  ext: both('التحويلة', 'Extension'),
  email: both('البريد الإلكتروني', 'E-mail'),
  photo: both('الصورة', 'Photo'),
  logo: both('الشعار', 'Logo'),
  signature: both('التوقيع', 'Signature'),
  card: both('بطاقة الموظف', 'Staff card'),
  greeting: both('التهنئة', 'Greeting'),
  certificate: both('الشهادة', 'Certificate'),
  poster: both('لوحة الفريق', 'Team poster'),
}

const PARTS: Record<string, Both> = {
  ground: both('الخلفية', 'Background'),
  plate: both('الخلفية', 'Background'),
  scene: both('المشهد', 'Picture'),
  picture: both('الرسمة', 'Drawing'),
  cloth: both('النقش', 'Pattern'),
  lines: both('النقش', 'Pattern'),
  sign: both('رمز المناسبة', 'Sign of the day'),
  band: both('نقش الاسم', 'Pattern of the name'),
  strip: both('نقش الاسم', 'Pattern of the name'),
  edge: both('الحافة', 'Edge'),
  axis: both('الخط الفاصل', 'Dividing line'),
  rule: both('الخط الفاصل', 'Dividing line'),
  tile: both('مربع الحرف', 'Letter tile'),
  name: both('الاسم', 'Name'),
  first: both('الاسم الأول', 'First name'),
  rest: both('بقية الاسم', 'Rest of the name'),
  initial: both('الحرف الأول', 'First letter'),
  title: both('المسمى الوظيفي', 'Job title'),
  dept: both('القسم', 'Department'),
  office: both('اسم الجهة', 'Company name'),
  nameplate: both('اسم الجهة', 'Company name'),
  mark: both('حرف الجهة', 'Company letter'),
  address: both('العنوان', 'Address'),
  officePhone: both('هاتف الجهة', 'Office phone'),
  web: both('الموقع الإلكتروني', 'Web address'),
  code: both('رمز المسح', 'Code to scan'),
  codePlate: both('خلفية الرمز', 'Background of the code'),
  roof: both('المساحة الملوّنة', 'Field of colour'),
  hem: both('حافة المظلة', 'Edge of the awning'),
  frame: both('إطار الصورة', 'Frame of the photo'),
  letterGround: both('خلفية الحرف', 'Background of the letter'),
  numberWord: both('الكلمة بجانب الرقم', 'Words beside the number'),
  found: both('سؤال من يجد البطاقة', 'Question to the finder'),
  please: both('طلب الإعادة', 'Return request'),
  greeting: both('التهنئة', 'Greeting'),
  wish: both('السطر الصغير', 'Small line'),
  heading: both('عنوان الشهادة', 'Certificate title'),
  before: both('النص قبل الاسم', 'Text before the name'),
  after: both('النص بعد الاسم', 'Text after the name'),
  signer: both('اسم الموقّع', 'Signer'),
  signerTitle: both('منصب الموقّع', 'Position of the signer'),
}
/** What a part of a page is called. both: the page shows two languages, so the name says which one is meant. */
export function partName(id: string, screen: Lang, both = false): string {
  const end = /(Ar|En)$/.exec(id)?.[1]
  const name = PARTS[end ? id.slice(0, -2) : id]?.[screen] ?? (Object.hasOwn(FIELD_NAMES, id) ? FIELD_NAMES[id as Field][screen] : id)
  return !end || !both ? name
    : screen === 'ar' ? `${name} ${end === 'Ar' ? 'بالعربية' : 'بالإنجليزية'}`
    : `${name} in ${end === 'Ar' ? 'Arabic' : 'English'}`
}

// ---- remarks about the list and the finished pages

/**
 * label: the few words beside the circle. reason: what is wrong. help: what would be right, or what helps. The buttons: take takes over
 * the better value in problem.fix, keep leaves it as it is, see accept(), and drop takes one of two equal rows out, see withoutSecond().
 */
export type Said = { label: Both; reason: Both; help?: Both; take?: Both; keep?: Both; drop?: Both }

/** A number runs from left to right, also inside an Arabic sentence, and stays on one line. */
const inOnePiece = (value: string): string => `\u2066${value.replaceAll(' ', '\u00A0')}\u2069`
const pixels = ([w, h]: [number, number]): Both => both(inOnePiece(`${w} × ${h}`), `${w} × ${h}`)
const staff = (n: number): string => count(n, 'موظف واحد', 'موظفين اثنين', '# موظفين', '# موظفًا')

const AS_IS = both('صحيح كما هو', 'It is right as it is')
const NUMBER_AS_IS = both('الرقم صحيح كما هو', 'It is right as it is')
const EMAIL_AS_IS = both('البريد صحيح كما هو', 'It is right as it is')
const EMPTY = both('تركه فارغًا', 'Leave it empty'), WITHOUT_PHOTO = both('بطاقة بلا صورة', 'Make the card without a photo')
const NEVER_GUESSED = both(
  'اكتبه كما يكتبه صاحبه، فالأسماء هنا لا تُخمَّن.',
  'Write it the way the person writes it. Names are never guessed here.')
const ALL_RIGHT = both('كلها صحيحة', 'All are right'), TOO_LONG = both('أطول من مكانه', 'Too long for its place')
const NOT_CUT = both(
  'وسّع العمود في إكسل وانسخ القائمة من جديد، أو افتح ملف \u200E.xlsx نفسه هنا.',
  'Make the column wider in Excel and copy the list again, or open the .xlsx file itself here.')
const useInstead = (value = ''): Both => both(`استخدام ${inOnePiece(value)}`, `Use ${value}`)

/** «الجوال ناقص خانة»: the row shows two numbers, so the words say which one is meant. A digit is «خانة», and «رقم» the whole number. */
const inRow = (field: Problem['field']): string => (field === 'phone' ? 'الهاتف' : 'الجوال')
const inBox = (field: Problem['field']): Both =>
  (field === 'phone' ? both('رقم الهاتف هذا', 'This phone number') : both('رقم الجوال هذا', 'This mobile number'))
const shorter = (n = 1): Both => both(count(n, 'تنقصه خانة', 'تنقصه خانتان', 'تنقصه # خانات', 'تنقصه # خانة'), `${digits(n)} short`)
const longer = (n = 1): Both => both(count(n, 'خانة زائدة', 'خانتان زائدتان', '# خانات زائدة', '# خانة زائدة'), `${digits(n)} too many`)
/** "A Saudi mobile number has 9 digits after +966. This one has 8." */
const needed = ({ digits, country, field }: Problem): { help?: Both } => {
  if (!digits || !country) return {}
  const [has, needs] = digits, { code } = PLANS[country]
  const kind = (country === 'SA' ? 'Saudi ' : '') + (field === 'phone' ? 'phone' : 'mobile')
  return {
    help: both(
      `بعد \u200E+${code} تأتي ${count(needs, '', '', '# خانات', '# خانة')}، وهنا ${has}${has < needs ? ' فقط' : ''}.`,
      `A ${kind} number has ${needs} digits after +${code}. This one has ${has}.`),
  }
}

/** name: what the detail is called. names: of the others whom it is about, and n: how many they are. */
type Values = Problem & { n: number; name: Both; names: Both }

const SENTENCES: Record<Code, (values: Values) => Said> = {
  'name.ar.missing': () => ({
    label: both('بلا اسم عربي', 'No Arabic name'),
    reason: both('الاسم العربي ناقص.', 'The Arabic name is missing.'),
    help: NEVER_GUESSED,
    keep: both('الاكتفاء بالإنجليزية', 'Use English only'),
  }),
  'name.en.missing': () => ({
    label: both('بلا اسم إنجليزي', 'No English name'),
    reason: both('الاسم الإنجليزي ناقص.', 'The English name is missing.'),
    help: NEVER_GUESSED,
    keep: both('الاكتفاء بالعربية', 'Use Arabic only'),
  }),
  'name.ar.letters': () => ({
    label: both('ليس بأحرف عربية', 'Not in Arabic letters'),
    reason: both('مكان الاسم بالعربية ليست فيه أحرف عربية.', 'The place for the Arabic name has no Arabic letters in it.'),
    keep: AS_IS,
  }),
  'name.en.letters': () => ({
    label: both('ليس بأحرف إنجليزية', 'Not in English letters'),
    reason: both('مكان الاسم بالإنجليزية فيه أحرف عربية.', 'The place for the English name has Arabic letters in it.'),
    keep: AS_IS,
  }),
  'name.en.form': ({ why, fix }) => ({
    label: why === 'comma' ? both('الإنجليزي يبدأ بالعائلة', 'Family name first')
      : why === 'small' ? both('الإنجليزي بأحرف صغيرة', 'All in small letters')
      : both('الإنجليزي بأحرف كبيرة', 'All in capitals'),
    reason: why === 'comma' ? both('اسم العائلة مكتوب قبل الاسم الأول.', 'The family name stands before the first name.')
      : why === 'small' ? both('الاسم الإنجليزي مكتوب كله بأحرف صغيرة.', 'The English name is all in small letters.')
      : both('الاسم الإنجليزي مكتوب كله بأحرف كبيرة.', 'The English name is all in capital letters.'),
    take: useInstead(fix), keep: AS_IS,
  }),
  'name.lost': () => ({
    label: both('ضاعت الأحرف', 'Letters are lost'),
    reason: both('ضاعت أحرف الاسم حين حُفظ الملف.', 'The letters of this name were lost when the file was saved.'),
    help: both(
      'اكتب الاسم من جديد، أو احفظ القائمة بصيغة \u200E.xlsx وافتحها مرة أخرى.',
      'Type the name again, or save the list as .xlsx and open it once more.'),
  }),
  'name.long': () => ({
    label: both('الاسم طويل', 'Name too long'),
    reason: both('هذا الاسم أطول من مكانه على البطاقة.', 'This name is too long for the card.'),
    help: both(
      'استخدم صيغة أقصر على البطاقة والتهنئة، ويبقى الاسم الكامل في التوقيع.',
      'Use a shorter form on the card and the greeting. The signature keeps the full name.'),
    keep: both('إبقاؤه بخط صغير', 'Leave it in small letters'),
  }),
  'person.twice': ({ names }) => ({
    label: both('مكرر في القائمة', 'In the list twice'),
    reason: both(`الشخص نفسه مكتوب أكثر من مرة: ${names.ar}.`, `The same person is in the list more than once: ${names.en}.`),
    help: both('احذف الصف الزائد.', 'Remove the extra row.'),
    drop: both('حذف الثاني', 'Remove the second one'),
    keep: both('هما موظفان مختلفان', 'They are two people'),
  }),

  'number.missing': () => ({
    label: both('بلا رقم وظيفي', 'No staff number'),
    reason: both('لدى الآخرين رقم وظيفي، وهذا الصف بلا رقم.', 'The others have a staff number, this row has none.'),
    keep: EMPTY,
  }),
  'number.twice': ({ n, value }) => ({
    label: both('الرقم الوظيفي مكرر', 'Staff number used twice'),
    reason: both(`الرقم الوظيفي ${value} عند ${staff(n + 1)}.`, `${n === 1 ? 'Two' : n + 1} people have the staff number ${value}.`),
    help: both('صحّح الرقم الخطأ منهما.', 'Correct the one that is wrong.'),
    keep: n > 1 ? ALL_RIGHT : both('كلاهما صحيح', 'Both are right'),
  }),
  'number.zero': ({ fix }) => ({
    label: both('ينقصه صفر؟', 'Zero missing?'),
    reason: both('بقية الأرقام أطول. ربما حذف إكسل الصفر من البداية.', 'The other numbers are longer. Excel may have taken the zero away.'),
    take: useInstead(fix),
    keep: AS_IS,
  }),

  'phone.missing': () => ({
    label: both('بلا رقم جوال', 'No mobile number'),
    reason: both('لدى معظم الموظفين رقم جوال، وهذا الصف بلا رقم.', 'Most people have a mobile number, this row has none.'),
    keep: EMPTY,
  }),
  'phone.short': problem => {
    const by = shorter(problem.count), it = inBox(problem.field)
    return {
      label: both(`${inRow(problem.field)} ${count(problem.count ?? 1, 'ناقص خانة', 'ناقص خانتين', 'ناقص # خانات', 'ناقص # خانة')}`, upper(by.en)),
      reason: both(`${it.ar} ${by.ar}.`, `${it.en} is ${by.en}.`),
      ...needed(problem),
      keep: NUMBER_AS_IS,
    }
  },
  'phone.long': problem => {
    const by = longer(problem.count), it = inBox(problem.field)
    return {
      label: both(`في ${inRow(problem.field)} ${by.ar}`, upper(by.en)),
      reason: both(`في ${it.ar} ${by.ar}.`, `${it.en} has ${by.en}.`),
      ...needed(problem),
      keep: NUMBER_AS_IS,
    }
  },
  'phone.letter': ({ field, fix }) => ({
    label: both(`في ${inRow(field)} حرف`, 'Letter in the number'),
    reason: both(`في ${inBox(field).ar} حرف.`, `There is a letter in ${inBox(field).en.toLowerCase()}.`),
    ...(fix && { take: useInstead(fix) }),
    keep: NUMBER_AS_IS,
  }),
  'phone.damaged': () => ({
    label: both('اختصره إكسل', 'Cut short by Excel'),
    reason: both('اختصر إكسل هذا الرقم وضاعت بقيته.', 'Excel shortened this number and the rest of it is gone.'),
    help: NOT_CUT,
  }),
  'phone.example': ({ country = 'SA' }) => ({
    label: both('رقم للتجربة', 'Example number'),
    reason: both('هذا رقم للتجربة، ولا يصل إلى أحد.', 'This is an example number. Nobody can be reached on it.'),
    help: both(
      `بعد \u200E+${PLANS[country].code} لا يبدأ أي رقم حقيقي بالصفر.`,
      `After +${PLANS[country].code} a real number never begins with 0.`),
    keep: NUMBER_AS_IS,
  }),
  'mobile.twice': ({ n, names }) => ({
    label: both('الجوال مكرر', 'Mobile used twice'),
    reason: both(
      `رقم الجوال نفسه لدى ${names.ar}. هل هذا مقصود؟`,
      `${names.en} ${n === 1 ? 'has' : 'have'} the same mobile number. Is that right?`),
    keep: AS_IS,
  }),

  'email.missing': () => ({
    label: both('بلا بريد', 'No e-mail'),
    reason: both('لدى معظم الموظفين بريد إلكتروني، وهذا الصف بلا بريد.', 'Most people have an e-mail address, this row has none.'),
    keep: EMPTY,
  }),
  'email.broken': ({ why, fix }) => ({
    label: both('البريد يبدو خاطئًا', 'E-mail looks wrong'),
    reason: why === 'at' ? both('لا توجد علامة @ في هذا البريد.', 'There is no @ in this e-mail address.')
      : why === 'space' ? both('في هذا البريد مسافة زائدة.', 'There is a space in this e-mail address.')
      : both('عنوان البريد هذا غير مكتمل.', 'This is not a complete e-mail address.'),
    help: both('مثال على الشكل الصحيح: name@example.com', 'It should look like name@example.com.'),
    ...(fix && { take: useInstead(fix) }),
    keep: EMAIL_AS_IS,
  }),
  'email.domain': ({ value = '', fix = '', count: others = 0 }) => {
    const [now, usual] = [value, fix].map(address => address.split('@')[1])
    return {
      label: both('البريد يبدو خاطئًا', 'E-mail looks wrong'),
      reason: both('نهاية هذا البريد تختلف عن بريد بقية الزملاء.', 'This e-mail address ends differently from the others.'),
      help: both(
        `ينتهي بـ ${now}، وبقية العناوين (${others}) تنتهي بـ ${usual}.`,
        `It ends in ${now}. The other ${others} end in ${usual}.`),
      take: useInstead(usual),
      keep: EMAIL_AS_IS,
    }
  },
  'email.twice': ({ n, names }) => ({
    label: both('البريد مكرر', 'E-mail used twice'),
    reason: both(
      `عنوان البريد نفسه لدى ${names.ar}. هل هذا مقصود؟`,
      `${names.en} ${n === 1 ? 'has' : 'have'} the same e-mail address. Is that right?`),
    keep: AS_IS,
  }),

  'title.missing': ({ field }) => ({
    label: both('بلا مسمى وظيفي', 'No job title'),
    reason: field === 'titleAr'
      ? both('المسمى العربي ناقص.', 'The Arabic job title is missing.')
      : both('المسمى الإنجليزي ناقص.', 'The English job title is missing.'),
    help: both('لدى معظم الموظفين مسمى وظيفي.', 'Most people have one.'),
    keep: EMPTY,
  }),
  'photo.missing': () => ({
    label: both('بلا صورة', 'No photo'),
    reason: both('لا توجد صورة بعد.', 'There is no photo yet.'),
    help: both('البطاقة تبدو مكتملة حتى بلا صورة.', 'The card looks finished without one too.'),
    keep: WITHOUT_PHOTO,
  }),
  'photo.unknown': () => ({
    label: both('الصورة غير موجودة', 'Photo not found'),
    reason: both('في القائمة اسم صورة لم تُضف بعد.', 'The list names a photo that has not been added.'),
    help: both('اسحب مجلد الصور إلى هنا.', 'Drop the folder with the photos here.'),
    keep: WITHOUT_PHOTO,
  }),
  'photo.small': ({ pixels: size }) => ({
    label: both('الصورة صغيرة', 'Photo too small'),
    reason: both('دقة هذه الصورة لا تكفي للطباعة.', 'This photo is too small for print.'),
    ...(size && {
      help: both(
        `مقاسها ${pixels(size.has).ar} بكسل، وهذه البطاقة تحتاج إلى ${pixels(size.needs).ar} على الأقل.`,
        `It has ${pixels(size.has).en} pixels. This card needs at least ${pixels(size.needs).en}.`),
    }),
    keep: both('طباعتها كما هي', 'Print it like this'),
  }),
  'text.long': ({ name }) => ({
    label: TOO_LONG,
    reason: both(
      `لا يتسع المكان لهذا النص (${name.ar}) إلا بخط صغير تصعب قراءته.`,
      `${name.en}: this text only fits in letters that are too small to read.`),
    keep: AS_IS,
  }),

  // about a look
  'words.long': () => ({
    label: TOO_LONG,
    reason: both('النص طويل، وتصعب قراءته على الجوال.', 'Too long, hard to read on a phone.'),
    help: both('اختصر النص، أو كبّر مكانه.', 'Shorten the words, or give them more room.'),
  }),
  'logo.small': ({ pixels: size }) => ({
    label: both('الشعار صغير', 'Logo too small'),
    reason: both('الشعار صغير، وقد لا يظهر واضحًا عند الطباعة.', 'This logo is small and may not print clearly.'),
    ...(size && {
      help: both(
        `مقاسه ${pixels(size.has).ar} بكسل، والمطلوب ${pixels(size.needs).ar} على الأقل.`,
        `It has ${pixels(size.has).en} pixels and needs at least ${pixels(size.needs).en}.`),
    }),
  }),
  'logo.busy': () => ({
    label: both('للشعار خلفية', 'Logo has a background'),
    reason: both('تعذّر فصل الشعار عن خلفيته.', 'This logo could not be taken off its background.'),
    help: both('يُفضَّل ملف PNG أو SVG بخلفية شفافة.', 'A PNG or SVG with a clear background works best.'),
  }),
  'code.small': () => ({
    label: both('الرمز دقيق جدًا', 'Code too fine'),
    reason: both(
      'مربعات رمز QR صغيرة وقد لا تقرؤها كل الهواتف.',
      'The squares of the QR code are small, and some phones may not read them.'),
    help: both('كبّر الرمز، أو قلّل ما فيه.', 'Make the code larger, or put less into it.'),
  }),
  'parts.touch': ({ parts = ['', ''], n }) => {
    const [ar, en] = (['ar', 'en'] as const).map(lang => parts.map(id => partName(id, lang, true)))
    return {
      label: both('جزآن متلامسان', 'Two parts touch'),
      reason: both(`تلامس بين «${ar![0]}» و«${ar![1]}».`, `${en![0]} touches ${en![1]![0]!.toLowerCase()}${en![1]!.slice(1)}.`),
      help: both(
        `يظهر ذلك عند ${staff(n || 1)}. حرّك أحدهما أو صغّره.`,
        `It happens for ${n > 1 ? `${n} people` : 'one person'}. Move one of them, or make it smaller.`),
    }
  },
  'parts.overlap': () => ({
    label: both('جزآن متداخلان', 'Two parts overlap'),
    reason: both(
      'جزآن من التوقيع أحدهما فوق الآخر، ولا تستطيع برامج البريد عرض ذلك.',
      'Two parts of the signature lie on top of each other, and mail programs cannot show that.'),
    help: both('حرّك أحدهما.', 'Move one of them.'),
  }),
  'signature.long': ({ sure }) => ({
    label: both('التوقيع طويل', 'Signature too long'),
    ...(sure
      ? {
        reason: both(
          'يقبل Gmail توقيعًا من 10,000 حرف على الأكثر مع رموز التنسيق، وهذا التوقيع أطول.',
          'Gmail takes at most 10,000 characters for a signature, formatting included, and this one is longer.'),
        help: both('اختر تصميمًا أبسط، أو أخفِ بعض البيانات.', 'Choose a simpler look, or leave out some details.'),
      }
      : {
        reason: both('قريب من حد Gmail وهو 10,000 حرف.', 'Close to the limit of Gmail (10,000).'),
        help: both('أخفِ بعض البيانات.', 'Leave out some details.'),
      }),
  }),
}

/**
 * When most of the list has the same trouble, it has one cause. So the words speak about all of these people at once, and so do
 * the buttons.
 */
const ONE_CAUSE = {
  reason: both(
    'يبدو أنه خطأ واحد في القائمة كلها، كعمود في غير مكانه.',
    'This looks like one mistake in the whole list, such as a wrong column.'),
  keep: ALL_RIGHT,
}
const AS_THEY_ARE = both('إبقاؤها كما هي', 'Leave them as they are')
const WITHOUT_PHOTOS = both('بطاقات بلا صور', 'Make the cards without photos')
const FOR_ALL: Partial<Record<Code, (values: Values) => Omit<Said, 'label'>>> = {
  'name.ar.letters': () => ONE_CAUSE,
  'name.en.letters': () => ONE_CAUSE,
  'phone.short': () => ONE_CAUSE,
  'phone.long': () => ONE_CAUSE,
  'phone.letter': () => ONE_CAUSE,
  'email.broken': () => ONE_CAUSE,
  'name.lost': () => ({
    reason: both('ضاعت أحرف هذه الأسماء حين حُفظ الملف.', 'The letters of these names were lost when the file was saved.'),
    help: both('احفظ القائمة بصيغة \u200E.xlsx وافتحها من جديد.', 'Save the list as .xlsx and open it again.'),
  }),
  'phone.damaged': () => ({
    reason: both('اختصر إكسل هذه الأرقام وضاعت بقيتها.', 'Excel shortened these numbers and the rest of them is gone.'),
    help: NOT_CUT,
  }),
  'person.twice': () => ({
    reason: both('معظم الموظفين مكتوبون أكثر من مرة.', 'Most people are in the list more than once.'),
    help: both('ربما لُصقت القائمة مرتين.', 'Perhaps it was pasted twice.'),
    keep: ALL_RIGHT,
  }),
  // value: all of them have the same one
  'number.twice': ({ n, value }) => ({
    reason: value
      ? both(`الرقم الوظيفي ${value} عند ${staff(n)}.`, `${n} people have the staff number ${value}.`)
      : both('معظم الأرقام الوظيفية مكررة.', 'Most staff numbers are used more than once.'),
    help: both('ربما ليس هذا عمود الرقم الوظيفي.', 'Perhaps this column does not hold the staff numbers.'),
    keep: ALL_RIGHT,
  }),
  'mobile.twice': ({ n, value }) => ({
    keep: AS_IS,
    reason: value
      ? both(`رقم الجوال نفسه عند ${staff(n)}. هل هذا مقصود؟`, `${n} people have the same mobile number. Is that right?`)
      : both('معظم أرقام الجوال مكررة. هل هذا مقصود؟', 'Most mobile numbers are used more than once. Is that right?'),
  }),
  'email.twice': ({ n, value }) => ({
    keep: AS_IS,
    reason: value
      ? both(`عنوان البريد نفسه عند ${staff(n)}. هل هذا مقصود؟`, `${n} people have the same e-mail address. Is that right?`)
      : both('معظم عناوين البريد مكررة. هل هذا مقصود؟', 'Most e-mail addresses are used more than once. Is that right?'),
  }),
  'phone.example': ({ name }) => ({
    reason: both(
      `أرقام ${name.ar} في هذه القائمة للتجربة، ولا تصل إلى أحد.`,
      `The ${name.en.toLowerCase()} numbers in this list are examples. Nobody can be reached on them.`),
    keep: AS_IS,
  }),
  'photo.unknown': () => ({
    reason: both('في القائمة أسماء صور لم تُضف بعد.', 'The list names photos that have not been added yet.'),
    keep: WITHOUT_PHOTOS,
  }),
  'photo.small': () => ({
    reason: both('دقة هذه الصور لا تكفي للطباعة.', 'These photos are too small for print.'),
    keep: both('طباعتها كما هي', 'Print them like this'),
  }),
  'name.long': ({ n }) => ({
    reason: both(
      `${count(n, 'اسم واحد أطول من مكانه', 'اسمان أطول من مكانهما', '# أسماء أطول من مكانها', '# اسمًا أطول من مكانه')} على البطاقة.`,
      `${n} names are too long for the card.`),
    keep: AS_THEY_ARE,
  }),
  'name.en.form': ({ why }) => ({
    take: both('كتابتها كلها مثل Huda Al-Warraq', 'Write them all like Huda Al-Warraq'),
    keep: AS_IS,
    reason: why === 'comma' ? both('في هذه الأسماء اسم العائلة قبل الاسم الأول.', 'In these names the family name stands first.')
      : why === 'small' ? both('هذه الأسماء الإنجليزية مكتوبة كلها بأحرف صغيرة.', 'These English names are all in small letters.')
      : both('هذه الأسماء الإنجليزية مكتوبة كلها بأحرف كبيرة.', 'These English names are all in capital letters.'),
  }),
  'text.long': ({ name }) => ({
    reason: both(
      `لا يتسع المكان لهذه النصوص (${name.ar}) إلا بخط صغير تصعب قراءته.`,
      `${name.en}: these texts only fit in letters that are too small to read.`),
    keep: AS_THEY_ARE,
  }),
}

/** The heading of a remark about many, with their number behind it. «الجوال ناقص خانة: 30» would say that place 30 is missing. */
const HEADINGS: Partial<Record<Code, Both>> = {
  'name.ar.letters': both('أسماء ليست بأحرف عربية', 'Names not in Arabic letters'),
  'name.en.letters': both('أسماء ليست بأحرف إنجليزية', 'Names not in English letters'),
  'name.lost': both('أسماء ضاعت أحرفها', 'Names that lost their letters'),
  'name.long': both('أسماء أطول من البطاقة', 'Names too long for the card'),
  'person.twice': both('أسماء مكررة', 'Names in the list twice'),
  'number.twice': both('أرقام وظيفية مكررة', 'Staff numbers used twice'),
  'phone.short': both('أرقام ناقصة', 'Numbers too short'),
  'phone.long': both('أرقام أطول من اللازم', 'Numbers too long'),
  'phone.letter': both('أرقام فيها أحرف', 'Numbers with letters in them'),
  'phone.damaged': both('أرقام اختصرها إكسل', 'Numbers cut short by Excel'),
  'phone.example': both('أرقام للتجربة', 'Example numbers'),
  'mobile.twice': both('رقم جوال مشترك بينهم', 'Sharing one mobile number'),
  'email.twice': both('بريد مشترك بينهم', 'Sharing one e-mail address'),
  'email.broken': both('عناوين بريد فيها خطأ', 'E-mail addresses that look wrong'),
  'photo.unknown': both('صور غير موجودة', 'Photos not found'),
  'photo.small': both('صور صغيرة', 'Photos too small'),
  'text.long': both('نصوص أطول من مكانها', 'Texts too long for their place'),
}

/** What many people do not have, for one sentence about all of them. */
const LACKS: Partial<Record<Code, (field: Problem['field']) => Both>> = {
  'name.ar.missing': () => both('اسم عربي', 'Arabic name'),
  'name.en.missing': () => both('اسم إنجليزي', 'English name'),
  'number.missing': () => both('رقم وظيفي', 'staff number'),
  'phone.missing': () => both('رقم جوال', 'mobile number'),
  'email.missing': () => both('بريد إلكتروني', 'e-mail address'),
  'photo.missing': () => both('صورة', 'photo'),
  'title.missing': field =>
    (field === 'titleAr' ? both('مسمى وظيفي بالعربية', 'job title in Arabic') : both('مسمى وظيفي بالإنجليزية', 'job title in English')),
}

/** A remark in words. people: the list, for remarks that name somebody. A remark about many people says how many they are. */
export function sentence(problem: Problem, people: Person[] = []): Said {
  const { code, field, others = [] } = problem, n = others.length, everybody = n >= people.length, more = n > 3 ? ` +${n - 3}` : ''
  const named = (screen: Lang) => others.slice(0, 3).map(id => {
    const one = people.find(person => person.id === id)
    return (one && nameOf(one, screen)) || id
  })
  const values = { ...problem, n, name: FIELD_NAMES[field], names: both(named('ar').join('، ') + more, named('en').join(', ') + more) }
  const said = SENTENCES[code](values)
  if (problem.person || !problem.others) return said

  const heading = HEADINGS[code] ?? said.label, label = both(`${heading.ar}: ${n}`, `${heading.en}: ${n}`), lack = LACKS[code]?.(field)
  if (field === 'nameAr' || field === 'nameEn') {
    if (lack && !problem.sure) return { label, reason: inOneLanguage(field === 'nameEn' ? 'ar' : 'en', everybody), keep: AS_IS }
  }
  if (code === 'photo.missing' && everybody) return { label, reason: both('لا توجد صور بعد.', 'No photos yet.'), keep: WITHOUT_PHOTOS }
  if (!lack) return { ...(FOR_ALL[code]?.(values) ?? said), label }
  return {
    label,
    keep: field.startsWith('name') ? said.keep! : EMPTY,
    reason: everybody ? both(
      `لا أحد في القائمة لديه ${lack.ar}.`,
      `Nobody in the list has a${/^[AE]/i.test(lack.en) ? 'n' : ''} ${lack.en}.`)
    : both(
      `${count(n, 'موظف واحد', 'موظفان', '# موظفين', '# موظفًا')} بلا ${lack.ar}، منهم ${named('ar').join(' و')}. هل هذا مقصود؟`,
      `${n} people have no ${lack.en}, among them ${named('en').join(', ')}. Is that right?`),
  }
}
const inOneLanguage = (language: Lang, all: boolean): Both => (language === 'ar'
  ? all
    ? both('في قائمتك أسماء عربية فقط، لذلك كل شيء بالعربية.', 'Your list has Arabic names only, so everything is made in Arabic.')
    : both(
      'معظم الأسماء في قائمتك بالعربية فقط، لذلك كل شيء بالعربية.',
      'Most names in your list are in Arabic only, so everything is made in Arabic.')
  : all ? both(
    'في قائمتك أسماء إنجليزية فقط، لذلك كل شيء بالإنجليزية.',
    'Your list has English names only, so everything is made in English.')
  : both(
    'معظم الأسماء في قائمتك بالإنجليزية فقط، لذلك كل شيء بالإنجليزية.',
    'Most names in your list are in English only, so everything is made in English.'))

// ---- the lines under the head of the list

/**
 * What a button of a line starts. again: the list is pasted once more. language: the office chooses its languages. photos: photos are
 * added. shorten, tidy and keep: shortenAll(), tidyAll() and accept(), each with the problem of the line.
 */
export type Act = { does: 'again' | 'language' | 'photos' | 'shorten' | 'tidy' | 'keep'; label: Both }
/** Only one mistake in most of the list has a head, and it is counted as one thing to fix. All others are questions and choices. */
export type Line = { problem: Problem; head?: Both; text: Both; act?: Act; other?: Act }

const AGAIN: Act = { does: 'again', label: both('لصق القائمة من جديد', 'Paste the list again') }
const LANGUAGE: Act = { does: 'language', label: both('تعديل', 'Change') }
const PHOTOS: Act = { does: 'photos', label: both('إضافة الصور', 'Add photos') }
const SHORTEN: Act = { does: 'shorten', label: both('الاكتفاء بالاسم الأول واسم العائلة', 'Use first and last name') }

/** Questions and choices in the order in which they are said: first what decides about everything else. */
const PLACES: Partial<Record<Code, [place: number, act?: Act]>> = {
  'name.en.missing': [1, LANGUAGE],
  'name.ar.missing': [2, LANGUAGE],
  'photo.missing': [3, PHOTOS],
  'photo.unknown': [3, PHOTOS],
  'name.long': [4, SHORTEN],
  'mobile.twice': [5], 'email.twice': [5], 'phone.example': [6], 'name.en.form': [8],
}

/**
 * A mistake stands above all questions, and a gap that only some people have near the end. What nobody has gets no line: the
 * office knows what its own list holds.
 */
function placeOf({ code, sure, others }: Problem, people: Person[]): [place?: number, act?: Act] {
  if (sure) return [0, code === 'photo.small' ? PHOTOS : code === 'text.long' ? undefined : AGAIN]
  if (code.endsWith('.missing') && !code.startsWith('name') && others!.length < people.length) return [7]
  return PLACES[code] ?? []
}

/** What is said about the whole list, one line for each thing. */
export function linesOf(problems: readonly Problem[], people: Person[]): Line[] {
  const lines = problems.filter(({ person, others, field }) => !person && others && FIELDS.includes(field as Field)).flatMap(problem => {
    const [place, act] = placeOf(problem, people)
    return place === undefined ? [] : [{ place, line: lineOf(problem, people, act) }]
  })
  return lines.sort((a, b) => a.place - b.place).map(({ line }) => line)
}

function lineOf(problem: Problem, people: Person[], first?: Act): Line {
  const { label, reason, help, take, keep } = sentence(problem, people)
  const whole = (lang: Lang) => [reason, help].flatMap(part => part?.[lang] ?? []).join(' ')
  const [act, other] = [
    first,
    take && { does: 'tidy' as const, label: take },
    keep && { does: 'keep' as const, label: keep },
  ].filter(one => one !== undefined)
  return {
    problem,
    ...(problem.sure && { head: label }),
    text: both(whole('ar'), whole('en')),
    ...(act && { act }),
    ...(other && { other }),
  }
}

/**
 * What to send to the person who knows the answer, ready to paste into a chat. Nothing for remarks that the office has to
 * settle itself.
 */
export function question(problem: Problem, person: Person): Both | undefined {
  const [ar, en] = [firstNameOf(person, 'ar'), firstNameOf(person, 'en')]
  const ask = (wishAr: string, wishEn: string): Both =>
    both(`مرحبًا ${ar}، نرجو إرسال ${wishAr} شكرًا لك.`, `Hello ${en}, ${wishEn} Thank you.`)
  if (problem.field === 'number') return undefined // the office gives them out
  const which = problem.field === 'phone' ? both('رقم الهاتف المطلوب', 'phone number') : both('رقم الجوال المطلوب', 'mobile number')
  const short = shorter(problem.count)
  switch (problem.code) {
    case 'photo.missing':
      return ask(
        'صورة شخصية لبطاقة عملك، ويكفي أن تكون واضحة ومن الأمام.',
        'please send me a photo of yourself for your staff card. A clear one from the front is enough.')
    case 'photo.small':
      return ask(
        'صورة شخصية أكبر لبطاقة عملك، فدقة الصورة التي عندنا لا تكفي للطباعة.',
        'please send me a larger photo of yourself for your staff card. The one we have is too small for print.')
    case 'name.ar.missing':
      return ask(
        'اسمك مكتوبًا بالعربية لنضعه على بطاقة عملك.',
        'how do you write your name in Arabic? We need it for your staff card.')
    case 'name.en.missing':
      return ask(
        'اسمك مكتوبًا بالإنجليزية لنضعه على بطاقة عملك.',
        'how do you write your name in English? We need it for your staff card.')
    case 'title.missing':
      return problem.field === 'titleAr' ? ask(
        'مسماك الوظيفي بالعربية لنضعه على بطاقة عملك.',
        'what is your job title in Arabic? We need it for your staff card.')
      : ask('مسماك الوظيفي بالإنجليزية لنضعه على بطاقة عملك.', 'what is your job title in English? We need it for your staff card.')
    case 'phone.missing': return ask(`${which.ar} في توقيع بريدك.`, `which ${which.en} should be in your e-mail signature?`)
    case 'phone.short':
      return ask(
        `${which.ar} في توقيع بريدك، فالرقم المسجل عندنا ${short.ar}.`,
        `which ${which.en} should be in your e-mail signature? The one we have is ${short.en}.`)
    case 'phone.long': case 'phone.letter': case 'phone.damaged': case 'phone.example':
      return ask(
        `${which.ar} في توقيع بريدك، فالرقم المسجل عندنا فيه خطأ.`,
        `which ${which.en} should be in your e-mail signature? The one we have looks wrong.`)
    case 'email.missing': return ask('عنوان البريد المطلوب في توقيعك.', 'which e-mail address should be in your signature?')
    case 'email.broken': case 'email.domain':
      return ask(
        'عنوان البريد المطلوب في توقيعك، فالعنوان المسجل عندنا يبدو خاطئًا.',
        'which e-mail address should be in your signature? The one we have looks wrong.')
    default: return undefined
  }
}

/** A colour picked by hand that could not be read where it stands. */
export const ADJUSTED = both('عُدّل اللون قليلًا حتى تسهل القراءة.', 'The colour was changed a little so that it can be read.')

/** Whether white letters can stand on the colour of the office. on: the contrast of white on it, as in palette(). */
export const whiteOn = (contrast: number): Both =>
  (contrast < 4.5
    ? both('الكتابة البيضاء عليه غير واضحة، لذلك صارت داكنة.', 'White letters on it are hard to read, so the letters turn dark.')
    : both(
      `الكتابة البيضاء عليه واضحة (${contrast.toFixed(1)} إلى 1).`,
      `White letters on it are easy to read (${contrast.toFixed(1)} to 1).`))

// ---- lists and files

/** Why a file cannot be used, with its name: label says what is wrong and reason what helps. */
export const TROUBLE: Record<ListTrouble, (file: string) => Said> = {
  'old-excel': file => ({
    label: both(`الملف ${file} محفوظ بصيغة إكسل القديمة (قبل 2007).`, `${file} is in the Excel format from before 2007.`),
    reason: both(
      'افتحه في إكسل، واختر «حفظ باسم»، ثم الصيغة ‎.xlsx، أو انسخ الخلايا من إكسل والصقها هنا.',
      'Open it in Excel, choose Save as, and pick “Excel workbook (.xlsx)”. Or copy the cells in Excel and paste them here.'),
  }),
  locked: file => ({
    label: both(`الملف ${file} محمي بكلمة مرور.`, `${file} is protected with a password.`),
    reason: {
      ar: 'افتحه في إكسل، واحفظ نسخة بلا كلمة مرور، ثم اخترها.',
      en: 'Open it in Excel, save a copy without the password and choose that one.',
    },
  }),
  broken: file => ({
    label: both(`الملف ${file} تالف.`, `${file} is damaged.`),
    reason: both('افتحه في إكسل واحفظه من جديد.', 'Open it in Excel and save it again.'),
  }),
  big: file => ({
    label: both(`الملف ${file} أكبر بكثير من قائمة موظفين.`, `${file} is much bigger than a staff list.`),
    reason: both('انسخ صفوف الموظفين وحدها والصقها هنا.', 'Copy only the rows with people and paste them here.'),
  }),
  empty: file => ({
    label: both(`لا شيء في الملف ${file}.`, `There is nothing in ${file}.`),
    reason: both('تكون الأسماء في عمود واحد، وكل اسم في صف.', 'Put the names in one column, one name in each row.'),
  }),
  'not-a-list': file => ({
    label: both(`الملف ${file} ليس جدولًا.`, `${file} is not a table.`),
    reason: {
      ar: 'انسخ الأسماء والصقها هنا، أو احفظ القائمة بصيغة ‎.xlsx',
      en: 'Copy the names and paste them here, or save the list as an Excel workbook (.xlsx).',
    },
  }),
  'no-names': file => ({
    label: both(`لا توجد أسماء في الملف ${file}.`, `There are no names in ${file}.`),
    reason: both('تكون الأسماء في عمود واحد، وكل اسم في صف.', 'Put the names in one column, one name in each row.'),
  }),
  photo: file => ({
    label: both(`لا يستطيع هذا المتصفح فتح ${file}.`, `This browser cannot open ${file}.`),
    reason: both('احفظ الصورة بصيغة JPEG ثم أضفها من جديد.', 'Save the photo as JPEG and add it again.'),
  }),
  logo: file => ({
    label: both(`الملف ${file} ليس صورة.`, `${file} is not a picture.`),
    reason: both('اختر ملفًا بصيغة SVG أو PNG أو JPEG.', 'Choose an SVG, PNG or JPEG file.'),
  }),
  'not-saved-here': file => ({
    label: both(`الملف ${file} لم يُحفظ من زملاء.`, `${file} was not saved by Zumala.`),
    reason: {
      ar: 'اختر الملف الذي حفظته للمرة القادمة. ولإضافة قائمة جديدة الصقها أو افتح ملف إكسل.',
      en: 'Choose the file you saved for next time. To bring a new list, paste it or open the Excel file.',
    },
  }),
  newer: file => ({
    label: both(`الملف ${file} محفوظ من إصدار أحدث.`, `${file} was saved by a newer version.`),
    reason: both(
      'أعد تحميل الصفحة وأنت متصل بالإنترنت، ثم افتح الملف مرة أخرى.',
      'Reload this page while you are online, then open the file again.'),
  }),
}

export const LEFT_OUT: Record<LeftOut['why'], Both> = {
  'no-name': both('لا يوجد اسم في هذا الصف.', 'There is no name in this row.'),
  total: both('هذا صف المجموع.', 'This row is a total.'),
  'heading-again': both('عناوين الأعمدة مكررة هنا.', 'The headings are repeated here.'),
  'no-person': both('هذا الصف عنوان أو ملاحظة، وليس موظفًا.', 'This row is a heading or a note, not a person.'),
}

/** What tidying did while the list came in. n: phone numbers that are now written in one way. */
export const tidied = (n: number): Both =>
  both(
    `وصلت قائمتك، وتوحّدت كتابة ${count(n, 'رقم جوال واحد', 'رقمي جوال', '# أرقام جوال', '# رقم جوال')}.`,
    `Your list is in. ${n === 1 ? '1 phone number was' : `${n} phone numbers were`} tidied.`)

/**
 * Rows that are hidden in Excel. Somebody may have wanted that, or forgotten a filter, so the page says it and offers them:
 * INCLUDE_HIDDEN.
 */
export const hiddenRows = (n: number): Both =>
  both(
    count(
      n,
      'صف واحد مخفي في إكسل، فلم يُنقل.',
      'صفّان مخفيّان في إكسل، فلم يُنقلا.',
      '# صفوف مخفية في إكسل، فلم تُنقل.',
      '# صفًا مخفيًا في إكسل، فلم تُنقل.'),
    `${n === 1 ? 'One row is hidden in Excel and was' : `${n} rows are hidden in Excel and were`} left out.`)
export const INCLUDE_HIDDEN = both('إضافة الصفوف المخفية', 'Include hidden rows')

/** Letters that another program had garbled, and that are right again. n: cells. */
export const mendedIn = (n: number): Both =>
  both(
    `صُحّحت حروف مشوّهة في ${count(n, 'خلية واحدة', 'خليتين', '# خلايا', '# خلية')}.`,
    `Garbled letters in ${n} ${n === 1 ? 'cell' : 'cells'} were put right.`)

/** What is different since the last download, beside the name. */
export const changedIn = (fields: Changed['what']): Both => {
  const names: Partial<Record<Changed['what'][number], Both>> = {
    new: both('جديد', 'new'),
    languages: both('لغة أخرى', 'other languages'),
    letters: both('خط آخر على البطاقة', 'other letters on the card'),
    titleAr: both('مسمى جديد', 'new job title'),
    titleEn: both('مسمى جديد', 'new job title'),
    nameAr: both('اسم جديد', 'new name'),
    nameEn: both('اسم جديد', 'new name'),
    number: both('رقم وظيفي جديد', 'new staff number'),
    mobile: both('جوال جديد', 'new mobile number'),
    phone: both('هاتف جديد', 'new phone number'),
    ext: both('تحويلة جديدة', 'new extension'),
    email: both('بريد جديد', 'new e-mail'),
    photo: both('صورة جديدة', 'new photo'),
    deptAr: both('قسم جديد', 'new department'),
    deptEn: both('قسم جديد', 'new department'),
  }
  const said = [...new Map(fields.map(field => [names[field]!.en, names[field]!])).values()]
  return both(said.map(({ ar }) => ar).join('، '), said.map(({ en }) => en).join(', '))
}

/** "in 60 days". An occasion that has begun is said without a number. */
export const inDays = (n: number): Both =>
  (n < 0 ? both('هذه الأيام', 'now')
    : n === 0 ? both('اليوم', 'today')
    : n === 1 ? both('غدًا', 'tomorrow')
    : both(count(n, '', 'بعد يومين', 'بعد # أيام', 'بعد # يومًا'), `in ${n} days`))
export const MOON = both('موعد متوقع، والعبرة برؤية الهلال.', 'Expected date. The sighting of the moon decides.')
/** "Next: Founding Day, in 60 days" */
export const nextOccasion = ({ day, inDays: n }: Pick<Coming, 'day' | 'inDays'>): Both =>
  both(`المناسبة القادمة: ${DAYS[day].name.ar}، ${inDays(n).ar}`, `Next: ${DAYS[day].name.en}, ${inDays(n).en}`)

// ---- what goes out

type FileName =
  | Kind | 'contact' | 'pictures' | Part | 'page' | 'cards' | 'certificates' | 'contacts' | 'list' | 'forColleagues'
  | 'forPrinter' | 'forChat' | 'forOne' | 'toHandOver' | 'forNextTime'
/** Names of files and folders. */
export const FILE_NAMES: Record<Lang, Record<FileName, string>> = {
  ar: {
    signature: 'التوقيع', card: 'بطاقة الموظف', greeting: 'التهنئة', certificate: 'الشهادة', poster: 'لوحة الفريق',
    contact: 'جهة الاتصال', pictures: 'الصور', front: 'الوجه', back: 'الظهر', square: 'مربعة', chat: 'للمحادثة', upright: 'طولية',
    page: 'صفحة الموظفين', cards: 'بطاقات الموظفين', certificates: 'الشهادات', contacts: 'جهات الاتصال', list: 'قائمة الموظفين',
    forColleagues: 'لزملائك', forPrinter: 'للمطبعة', forChat: 'لواتساب', forOne: 'لكل موظف', toHandOver: 'للتسليم',
    forNextTime: 'للمرة القادمة',
  },
  en: {
    signature: 'Signature',
    card: 'Staff card',
    greeting: 'Greeting',
    certificate: 'Certificate',
    poster: 'Team poster',
    contact: 'Contact',
    pictures: 'Pictures',
    front: 'front',
    back: 'back',
    square: 'square',
    chat: 'chat',
    upright: 'upright',
    page: 'Staff page',
    cards: 'Staff cards',
    certificates: 'Certificates',
    contacts: 'Contacts',
    list: 'Staff list',
    forColleagues: 'For your colleagues',
    forPrinter: 'For the print shop',
    forChat: 'For WhatsApp',
    forOne: 'For each person',
    toHandOver: 'To hand over',
    forNextTime: 'For next time',
  },
}

/**
 * The message for the whole office. The link is the one thing that only the sender knows. In a second download the signature is
 * often the old one: then the message speaks about the greeting alone, and nobody pastes a signature again for nothing.
 */
export function messageForAll(greeting?: Coming['day'], signature = true): Both {
  const day = greeting && DAYS[greeting].name, sign = signature || !day
  const ready = sign
    ? both(
      `توقيع البريد الجديد ${day ? `وتهنئة ${day.ar} جاهزان` : 'جاهز'}`,
      `Your new e-mail signature ${day ? `and your ${day.en} greeting are` : 'is'}`)
    : both(`تهنئة ${day.ar} جاهزة`, `Your ${day.en} greeting is`)
  const steps = sign
    ? day
      ? both('واختاروا الاسم، ثم انسخوا التوقيع واحفظوا التهنئة', 'choose your name, copy your signature and save your greeting')
      : both('واختاروا الاسم، ثم انسخوا التوقيع', 'choose your name and copy your signature')
    : both('واختاروا الاسم، ثم احفظوا التهنئة', 'choose your name and save your greeting')
  const ar = [
    'الزملاء والزميلات الكرام،',
    'السلام عليكم ورحمة الله وبركاته،',
    `${ready.ar} لكل واحد منكم.`,
    `افتحوا صفحة الموظفين، ${steps.ar}:`,
    '[الصق رابط المجلد هنا]',
    'ومن وجد خطأ في بياناته فليردّ على هذه الرسالة.',
  ]
  const en = [
    'Hello everyone,',
    `${ready.en} ready.`,
    `Open the staff page, ${steps.en}:`,
    '[paste the link to the folder here]',
    'If one of your details is wrong, reply to this message.',
  ]
  return both(ar.join('\n'), en.join('\n'))
}
/** The message for one person: the lines above the signature. */
export const messageLines = (person: Person): Record<Lang, string[]> => ({
  ar: [
    `أهلًا ${firstNameOf(person, 'ar')}،`,
    'توقيعك الجديد تحت الخط: حدّده وانسخه، ثم الصقه في خانة التوقيع في برنامج البريد.',
    'وإن كان فيه خطأ فيكفي الرد على هذه الرسالة.',
  ],
  en: [
    `Hello ${firstNameOf(person, 'en')},`,
    'Your new e-mail signature is below the line. Select it, copy it and paste it into the signature box of your mail program.',
    'Is something wrong in it? A short reply is enough.',
  ],
})
export const MESSAGE_SUBJECT = both('توقيع بريدك الجديد', 'Your new e-mail signature')

/** What is being made right now: "Staff card 18 of 30". */
export const making = ({ what, done, all }: {
  what: 'signature' | 'folder' | 'card' | 'greeting' | 'certificate' | 'page'
  done: number
  all: number
}): Both => {
  const [ar, en] = ({
    signature: ['التوقيع', 'Signature'],
    folder: ['المجلد', 'Folder'],
    card: ['البطاقة', 'Staff card'],
    greeting: ['التهنئة', 'Greeting'],
    certificate: ['الشهادة', 'Certificate'],
    page: ['الموظف', 'Colleague'],
  } as const)[what]
  return both(`${ar} ${done} من ${all}`, `${en} ${done} of ${all}`)
}

/** The page that every colleague opens. */
export const EVERYONE = {
  title: both('توقيع بريدك', 'your e-mail signature'),
  language: both('العربية', 'English'), // each language in its own letters: the button names the other one
  find: both('ابحث عن اسمك', 'Find your name'),
  search: both('اسمك', 'Your name'),
  tryAgain: both('جرّب كتابة أخرى، أو الحروف الأولى فقط.', 'Try another spelling, or only the first letters.'),
  missing: both('اسمك غير موجود؟', 'Is your name missing?'),
  write: both('اكتبه بنفسك على التهنئة', 'Write it on the greeting yourself'),
  safe: {
    ar: 'في هذه الصفحة الأسماء والمسميات الوظيفية وعناوين بريد العمل، وليست فيها أرقام الجوال.',
    en: 'This page holds names, job titles and work e-mail addresses. Mobile numbers are not on it.',
  },
  safeIn: {
    ar: 'في هذه الصفحة أرقام جوال جميع الزملاء، فنرجو عدم تمريرها إلى أحد.',
    en: 'This page holds the mobile numbers of all colleagues. Please do not pass it on.',
  },
  back: both('كل الأسماء', 'All names'),
  mobile: both('رقم جوالك', 'Your mobile number'),
  mobileHint: both('يمكن تركه فارغًا، وهو لا يغادر هذا الجهاز.', 'You may leave it empty. It stays on this device.'),
  mobileHintIn: both('من قائمة الموظفين. يمكن تغييره أو تركه فارغًا.', 'From the staff list. You may change it or leave it empty.'),
  wrong: both('هل في البيانات خطأ آخر؟', 'Is another detail wrong?'),
  subject: both('بياناتي في صفحة الموظفين', 'My details on the staff page'),
  signature: both('توقيعك', 'Your signature'),
  copy: both('نسخ التوقيع', 'Copy signature'),
  copied: both('تم النسخ', 'Copied'),
  said: both('نُسخ التوقيع، وبقي لصقه في برنامج البريد.', 'The signature is copied. Now paste it into your mail program.'),
  notCopied: {
    ar: 'لم يسمح المتصفح بالنسخ. حدّد النص وانسخه بنفسك.',
    en: 'The browser did not allow copying. Select the text and copy it yourself.',
  },
  logo: both(
    'الشعار والصور لا تُنسخ مع التوقيع. احفظ الشعار من هنا، ثم أدرجه كصورة في مكانه.',
    'Pictures are not copied with the signature. Save the logo here, then insert it as a picture in its place.'),
  saveLogo: both('حفظ الشعار', 'Save logo'),
  photo: both(
    'المربع الرمادي مكان صورتك. الصورة نفسها ليست في هذه الصفحة، بل تظهر في رسائلك.',
    'The grey field is the place of your photo. The photo itself is not on this page, but in your mails.'),
  where: both('لصقه في برنامج البريد', 'Paste it into your mail program'),
  plainText: both('نسخ كنص عادي', 'Copy as plain text'),
  saveContact: both('حفظ جهة الاتصال', 'Save contact'),
  shape: both('المقاس', 'Shape'),
  square: both('مربع', 'Square'),
  chat: both('للمحادثة', 'Chat'),
  upright: both('طولي', 'Upright'),
  shapeNote: both('المربع للمحادثات، والطولي للحالة.', 'Square for chats, upright for Status.'),
  allShapesNote: both(
    'المربع يناسب كل مكان، ومقاس المحادثة يملأ مساحة أكبر فيها، والطولي للحالة.',
    'Square fits everywhere, Chat fills more of a conversation, Upright is for Status.'),
  share: both('مشاركة', 'Share'),
  save: both('حفظ الصورة', 'Save picture'),
  saved: both('ابحث عن الصورة في مجلد التنزيلات.', 'Look for the picture in your Downloads folder.'),
  savedOnPhone: {
    ar: 'الصورة في مجلد التنزيلات. ولإضافتها إلى صورك: اضغط مطوّلًا على التهنئة أعلاه، ثم اختر الحفظ.',
    en: 'The picture is in your downloads. To have it among your photos, hold your finger on the greeting above, then choose to save it.',
  },
  noGreeting: both('لا توجد تهنئة في هذه الصفحة.', 'There is no greeting on this page.'),
  foot: {
    ar: 'كل ما في هذه الصفحة يجري على جهازك، ولا يُرسل منها شيء.',
    en: 'Everything on this page happens on your device. Nothing is sent.',
  },
  old: {
    ar: 'متصفحك قديم ولا يمكنه عرض هذه الصفحة. حدّث جهازك، أو افتح الرابط من جهاز آخر.',
    en: 'This browser is too old to show this page. Please update your device, or open the link on another one.',
  },
  plain: {
    ar: 'افتح هذا الملف في متصفح الإنترنت. على الكمبيوتر: نزّله ثم انقر عليه مرتين. وعلى الجوال: افتح رابط الصفحة لا الملف المحفوظ. '
      + 'لا يوجد رابط؟ اطلبه ممن أرسل إليك هذا الملف.',
    en: 'Open this file in a web browser. On a computer, download it and then double-click it. '
      + 'On a phone, open the link to the page, not a saved file. No link? Ask whoever sent you this file for it.',
  },
} satisfies Record<string, Both>

export const yourGreeting = (day: Occasion): Both => both(`تهنئة ${DAYS[day].name.ar} باسمك`, `Your ${DAYS[day].name.en} greeting`)
/** What waits behind the own name. After the last day the greeting is gone, and the signature stays. */
export const promised = (signature: boolean, day?: Occasion): Both => {
  const ar = [signature && 'توقيع بريدك', day && yourGreeting(day).ar]
  const en = [signature && 'copy your e-mail signature', day && `save your ${DAYS[day].name.en} greeting`]
  return both(`وستجد ${ar.filter(Boolean).join(' و')}.`, `Then ${en.filter(Boolean).join(' and ')}.`)
}
export const noName = (words: string): Both => both(`لا يوجد اسم فيه «${words}»`, `No name with “${words}”`)
export const namesFound = (n: number): Both =>
  (n
    ? both(`النتائج: ${count(n, 'اسم واحد', 'اسمان', '# أسماء', '# اسمًا')}`, `${n === 1 ? '1 name' : `${n} names`} found`)
    : both('لا نتائج', 'No name found'))
export const colleagues = (n: number): Both =>
  both(count(n, 'موظف واحد', 'موظفان', '# موظفين', '# موظفًا'), n === 1 ? '1 colleague' : `${n} colleagues`)
export const writeTo = (person: Person): Both => both(`مراسلة ${firstNameOf(person, 'ar')}`, `Write to ${firstNameOf(person, 'en')}`)

/**
 * Where the signature goes. What stands in <b> is the name of a menu, as the help pages of these programs show it. Nobody has
 * tried them in the programs yet.
 */
export const PROGRAMS: { id: 'outlook' | 'gmail' | 'apple' | 'phone'; name: Both; steps: Both[]; note?: Both }[] = [
  {
    id: 'outlook',
    name: both('Outlook', 'Outlook'),
    steps: [
      {
        ar: 'من <b>إعدادات</b> إلى <b>الحسابات</b> ثم <b>تواقيع</b>.',
        en: 'Open <b>Settings</b>, then <b>Accounts</b>, then <b>Signatures</b>.',
      },
      both('إضافة توقيع، ثم اللصق في المربع الفارغ.', 'Add a signature and paste into the empty box.'),
      both('اختياره للرسائل الجديدة، ثم <b>حفظ</b>.', 'Choose it for new messages and save.'),
    ],
    note: {
      ar: 'في Outlook الأقدم على ويندوز: من رسالة جديدة «الرسالة»، ثم «توقيع»، ثم «تواقيع».',
      en: 'Older Outlook for Windows: in a new message choose Message, Signature, Signatures.',
    },
  },
  {
    id: 'gmail',
    name: both('Gmail', 'Gmail'),
    steps: [
      both('من رمز الإعدادات إلى <b>عرض جميع الإعدادات</b>.', 'Open <b>Settings</b>, then <b>See all settings</b>.'),
      {
        ar: 'في قسم <b>التوقيع</b>: إنشاء توقيع، ثم اللصق في المربع.',
        en: 'Go down to <b>Signature</b>, create one and paste into the box.',
      },
      both('زر <b>حفظ التغييرات</b> في أسفل الصفحة.', 'Press <b>Save Changes</b> at the bottom of the page.'),
    ],
  },
  {
    id: 'apple',
    name: both('Apple Mail', 'Apple Mail'),
    steps: [
      {
        ar: 'من <b>البريد</b> إلى <b>الإعدادات</b> ثم <b>التوقيعات</b>.',
        en: 'Open <b>Mail</b>, then <b>Settings</b>, then <b>Signatures</b>.',
      },
      both('إضافة توقيع بزر الزائد، ثم اللصق مكان النص الموجود.', 'Add a signature with the plus button and paste over its text.'),
      both('إلغاء <b>مطابقة الخط الافتراضي للرسالة دومًا</b>.', 'Switch off <b>Always match my default message font</b>.'),
    ],
  },
  {
    id: 'phone',
    name: both('الجوال', 'Phone'),
    steps: [
      both('يُضبط التوقيع على الكمبيوتر أولًا.', 'Set it up on your computer first.'),
      {
        ar: 'ثم يستخدمه تطبيق Gmail في الجوال، ما لم يكن للتطبيق توقيع خاص.',
        en: 'The Gmail app then uses it too, unless it has a signature of its own.',
      },
    ],
    note: both('وتطبيقات البريد الأخرى كثيرًا ما تحتفظ بالكلام وحده، ولها:', 'Other mail apps often keep only the words. For them:'),
  },
]
