// Every sentence of the library, in Arabic and in English. No other file speaks to a person. The words that are printed on the pieces are in words.ts.
import type { Code, Problem } from './checks.ts'
import type { Kind, Part } from './design.ts'
import type { ListTrouble } from './list-error.ts'
import type { Coming } from './occasions.ts'
import type { LeftOut } from './people.ts'
import { firstNameOf, nameOf, type Field, type Person } from './person.ts'
import type { Changed } from './staff.ts'
import { PLANS } from './phone.ts'
import type { Both, Lang } from './text.ts'
import { DAYS } from './words.ts'

const both = (ar: string, en: string): Both => ({ ar, en })
/** Arabic counts in its own way: one, two, 3 to 10, 11 to 99, and hundreds, which lose the ending. The last two digits decide: 103 is said like 3. # is the number. */
const count = (n: number, one: string, two: string, few: string, many: string): string => {
  const last = n % 100
  return (n === 1 ? one : n === 2 ? two : last > 10 ? many : last > 2 ? few : many.replaceAll('ًا', '')).replace('#', String(n))
}
const digits = (n: number): string => (n === 1 ? 'one digit' : `${n} digits`)
const upper = (text: string): string => text[0]!.toUpperCase() + text.slice(1)

// ---- names of things

export const FIELD_NAMES: Record<Field | 'logo' | Kind, Both> = {
  nameAr: { ar: 'الاسم بالعربية', en: 'Name in Arabic' }, nameEn: { ar: 'الاسم بالإنجليزية', en: 'Name in English' },
  titleAr: both('المسمى الوظيفي بالعربية', 'Job title in Arabic'), titleEn: both('المسمى الوظيفي بالإنجليزية', 'Job title in English'),
  deptAr: both('الإدارة بالعربية', 'Department in Arabic'), deptEn: both('الإدارة بالإنجليزية', 'Department in English'),
  number: both('الرقم الوظيفي', 'Staff number'), mobile: both('الجوال', 'Mobile'), phone: both('الهاتف', 'Phone'), ext: both('التحويلة', 'Extension'),
  email: both('البريد الإلكتروني', 'E-mail'), photo: both('الصورة', 'Photo'), logo: both('الشعار', 'Logo'),
  signature: both('التوقيع', 'Signature'), card: both('بطاقة الموظف', 'Staff card'), greeting: both('التهنئة', 'Greeting'), certificate: both('الشهادة', 'Certificate'), poster: both('الملصق', 'Poster'),
}

const PARTS: Record<string, Both> = {
  ground: both('الخلفية', 'Background'), plate: both('الخلفية', 'Background'), scene: both('المشهد', 'Picture'), picture: both('الرسمة', 'Drawing'), cloth: both('النقش', 'Pattern'), lines: both('النقش', 'Pattern'), sign: both('رمز المناسبة', 'Sign of the day'),
  band: both('الاسم بالسدو', 'Woven name'), strip: both('الاسم بالسدو', 'Woven name'), edge: both('الحافة', 'Edge'), axis: both('الخط الفاصل', 'Dividing line'), rule: both('الخط الفاصل', 'Dividing line'), tile: both('مربع الحرف', 'Letter tile'),
  name: both('الاسم', 'Name'), first: both('الاسم الأول', 'First name'), rest: both('بقية الاسم', 'Rest of the name'), initial: both('الحرف الأول', 'First letter'), title: both('المسمى الوظيفي', 'Job title'), dept: both('الإدارة', 'Department'),
  office: both('اسم الجهة', 'Company name'), nameplate: both('اسم الجهة', 'Company name'), mark: both('حرف الجهة', 'Company letter'), address: both('العنوان', 'Address'), officePhone: both('هاتف المكتب', 'Office phone'), web: both('الموقع الإلكتروني', 'Web address'),
  found: both('سؤال من يجد البطاقة', 'Question to the finder'), please: both('طلب الإعادة', 'Return request'), greeting: both('التهنئة', 'Greeting'), wish: both('السطر الصغير', 'Small line'),
  heading: both('عنوان الشهادة', 'Certificate title'), before: both('النص قبل الاسم', 'Text before the name'), after: both('النص بعد الاسم', 'Text after the name'), signer: both('اسم الموقّع', 'Signer'), signerTitle: both('منصب الموقّع', 'Position of the signer'),
}
/** What a part of a page is called. both: the page shows two languages, so the name says which one is meant. */
export function partName(id: string, screen: Lang, both = false): string {
  const end = /(Ar|En)$/.exec(id)?.[1], name = PARTS[end ? id.slice(0, -2) : id]?.[screen] ?? (Object.hasOwn(FIELD_NAMES, id) ? FIELD_NAMES[id as Field][screen] : id)
  return !end || !both ? name : screen === 'ar' ? `${name} ${end === 'Ar' ? 'بالعربية' : 'بالإنجليزية'}` : `${name} in ${end === 'Ar' ? 'Arabic' : 'English'}`
}

// ---- remarks about the list and the finished pages

/**
 * label: the few words beside the circle. reason: what is wrong. help: what would be right, or what helps. keep: the button that
 * leaves it as it is, see accept(). take: the button that takes over the better value in problem.fix.
 */
export type Said = { label: Both; reason: Both; help?: Both; keep?: Both; take?: Both }
type Values = Problem & { n: number; name: Both; names: Both; alone: boolean; whole?: boolean }

const AS_IS = both('صحيح كما هو', 'It is right as it is'), EMPTY = both('تركه فارغًا', 'Leave it empty')
const shorter = (n: number) => both(count(n, 'ينقصه رقم', 'ينقصه رقمان', 'تنقصه # أرقام', 'ينقصه # رقمًا'), `${digits(n)} short`)
const longer = (n: number) => both(count(n, 'رقم زائد', 'رقمان زائدان', '# أرقام زائدة', '# رقمًا زائدًا'), `${digits(n)} too many`)
const line = (field: Problem['field']) => (field === 'phone' ? both('رقم الهاتف هذا', 'This phone number') : both('رقم الجوال هذا', 'This mobile number'))
const pixels = ([w, h]: [number, number]) => `\u2066${w} × ${h}\u2069`
/** "A Saudi mobile number has 9 digits after +966. This one has 8." */
const needs = ({ digits, country, field }: Problem) => digits && country && { help: both(
  `بعد \u200E+${PLANS[country].code} تأتي ${count(digits[1], '', '', '# أرقام', '# رقمًا')}، وهنا ${digits[0]}${digits[0] < digits[1] ? ' فقط' : ''}.`,
  `A ${country === 'SA' ? 'Saudi ' : ''}${field === 'phone' ? 'phone' : 'mobile'} number has ${digits[1]} digits after +${PLANS[country].code}. This one has ${digits[0]}.`) }

const SENTENCES: Record<Code, (v: Values) => Said> = {
  'name.ar.missing': () => ({ label: { ar: 'بلا اسم عربي', en: 'No Arabic name' }, reason: { ar: 'الاسم العربي ناقص.', en: 'The Arabic name is missing.' }, help: { ar: 'اكتبه كما يكتبه صاحبه، فالأسماء هنا لا تُخمَّن.', en: 'Write it the way the person writes it. Names are never guessed here.' }, keep: { ar: 'الاكتفاء بالإنجليزية', en: 'Use English only' } }),
  'name.en.missing': () => ({ label: { ar: 'بلا اسم إنجليزي', en: 'No English name' }, reason: { ar: 'الاسم الإنجليزي ناقص.', en: 'The English name is missing.' }, help: { ar: 'اكتبه كما يكتبه صاحبه، فالأسماء هنا لا تُخمَّن.', en: 'Write it the way the person writes it. Names are never guessed here.' }, keep: both('الاكتفاء بالعربية', 'Use Arabic only') }),
  'name.ar.letters': () => ({ label: both('ليس بأحرف عربية', 'Not in Arabic letters'), reason: both('مكان الاسم بالعربية ليست فيه أحرف عربية.', 'The place for the Arabic name has no Arabic letters in it.'), keep: AS_IS }),
  'name.en.letters': () => ({ label: both('ليس بأحرف إنجليزية', 'Not in English letters'), reason: both('مكان الاسم بالإنجليزية فيه أحرف عربية.', 'The place for the English name has Arabic letters in it.'), keep: AS_IS }),
  'name.en.form': ({ why, fix = 'Huda Al-Warraq', whole }) => ({
    label: why === 'comma' ? both('العائلة قبل الاسم', 'Family name first') : why === 'small' ? both('كله بأحرف صغيرة', 'All in small letters') : both('كله بأحرف كبيرة', 'All in capitals'),
    reason: why === 'comma' ? (whole ? both('في هذه الأسماء اسم العائلة قبل الاسم الأول.', 'In these names the family name stands first.') : both('اسم العائلة مكتوب قبل الاسم الأول.', 'The family name stands before the first name.'))
      : whole ? both(`هذه الأسماء الإنجليزية مكتوبة كلها بأحرف ${why === 'small' ? 'صغيرة' : 'كبيرة'}.`, `These English names are all in ${why === 'small' ? 'small' : 'capital'} letters.`)
      : both(`الاسم الإنجليزي مكتوب كله بأحرف ${why === 'small' ? 'صغيرة' : 'كبيرة'}.`, `The English name is all in ${why === 'small' ? 'small' : 'capital'} letters.`),
    keep: AS_IS, take: whole ? both(`كتابتها كلها مثل ${fix}`, `Write them all like ${fix}`) : both(`استخدام ${fix}`, `Use ${fix}`) }),
  'name.lost': () => ({ label: both('ضاعت الأحرف', 'Letters are lost'), reason: both('ضاعت أحرف الاسم حين حُفظ الملف.', 'The letters of this name were lost when the file was saved.'),
    help: both('اكتب الاسم من جديد، أو احفظ القائمة بصيغة ‎.xlsx وافتحها مرة أخرى.', 'Type the name again, or save the list as .xlsx and open it once more.') }),
  'name.long': () => ({ label: both('الاسم طويل', 'Name too long'), reason: both('هذا الاسم أطول من مكانه على البطاقة.', 'This name is too long for the card.'),
    help: both('استخدم صيغة أقصر على البطاقة والتهنئة، ويبقى الاسم الكامل في التوقيع.', 'Use a shorter form on the card and the greeting. The signature keeps the full name.'), keep: both('إبقاؤه بخط صغير', 'Leave it in small letters') }),
  'text.long': ({ name }) => ({ label: both('أطول من المساحة', 'Too long for its place'), reason: both(`لا يتسع المكان لهذا النص (${name.ar}) إلا بخط صغير تصعب قراءته.`, `${name.en}: this text only fits in letters that are too small to read.`), keep: AS_IS }),
  'person.twice': ({ names }) => ({ label: { ar: 'الاسم مكرر', en: 'In the list twice' }, reason: both(`الشخص نفسه مكتوب أكثر من مرة: ${names.ar}.`, `The same person is in the list more than once: ${names.en}.`), help: both('احذف الصف الزائد.', 'Remove the extra row.'), keep: { ar: 'هما موظفان مختلفان', en: 'They are two people' } }),
  'number.missing': () => ({ label: both('بلا رقم وظيفي', 'No staff number'), reason: both('لدى الآخرين رقم وظيفي، وهذا الصف بلا رقم.', 'The others have a staff number, this row has none.'), keep: EMPTY }),
  'number.twice': ({ n, value = '' }) => ({ label: { ar: 'الرقم مكرر', en: 'Number used twice' }, reason: both(`الرقم الوظيفي ${value} عند ${count(n + 1, '', 'موظفين اثنين', '# موظفين', '# موظفًا')}.`, `${n === 1 ? 'Two' : n + 1} people have the staff number ${value}.`),
    help: { ar: 'صحّح الرقم الخطأ منهما.', en: 'Correct the one that is wrong.' }, keep: n > 1 ? both('كلها صحيحة', 'All are right') : { ar: 'كلاهما صحيح', en: 'Both are right' } }),
  'number.zero': ({ fix = '' }) => ({ label: both('ينقصه صفر؟', 'Zero missing?'), reason: both('بقية الأرقام أطول. ربما حذف إكسل الصفر من البداية.', 'The other numbers are longer. Excel may have taken the zero away.'), keep: AS_IS, take: both(`استخدام ${fix}`, `Use ${fix}`) }),
  'phone.missing': () => ({ label: both('بلا رقم جوال', 'No mobile number'), reason: both('لدى معظم الموظفين رقم جوال، وهذا الصف بلا رقم.', 'Most people have a mobile number, this row has none.'), keep: EMPTY }),
  'phone.short': v => { const by = shorter(v.count ?? 1), it = line(v.field); return { label: both(by.ar, upper(by.en)), reason: both(`${it.ar} ${by.ar}.`, `${it.en} is ${by.en}.`), ...needs(v), keep: { ar: 'الرقم صحيح كما هو', en: 'It is right as it is' } } },
  'phone.long': v => { const by = longer(v.count ?? 1), it = line(v.field); return { label: both(`فيه ${by.ar}`, upper(by.en)), reason: both(`في ${it.ar} ${by.ar}.`, `${it.en} has ${by.en}.`), ...needs(v), keep: { ar: 'الرقم صحيح كما هو', en: 'It is right as it is' } } },
  'phone.letter': ({ field, fix }) => ({ label: { ar: 'فيه حرف', en: 'Letter in the number' }, reason: both(`في ${line(field).ar} حرف.`, `There is a letter in ${line(field).en.toLowerCase()}.`), keep: { ar: 'الرقم صحيح كما هو', en: 'It is right as it is' }, ...(fix && { take: both(`استخدام \u202A${fix}\u202C`, `Use ${fix}`) }) }),
  'phone.damaged': () => ({ label: both('اختصره إكسل', 'Cut short by Excel'), reason: both('اختصر إكسل هذا الرقم وضاعت بقيته.', 'Excel shortened this number and the rest of it is gone.'),
    help: both('وسّع العمود في إكسل وانسخ القائمة من جديد، أو افتح ملف ‎.xlsx نفسه هنا.', 'Make the column wider in Excel and copy the list again, or open the .xlsx file itself here.') }),
  'phone.example': ({ country = 'SA' }) => ({ label: both('رقم للتجربة', 'Example number'), reason: both('هذا رقم للتجربة، ولا يصل إلى أحد.', 'This is an example number. Nobody can be reached on it.'),
    help: both(`بعد \u200E+${PLANS[country].code} لا يبدأ أي رقم حقيقي بالصفر.`, `After +${PLANS[country].code} a real number never begins with 0.`), keep: { ar: 'الرقم صحيح كما هو', en: 'It is right as it is' } }),
  'mobile.twice': ({ names, alone }) => ({ label: both('رقم جوال مكرر؟', 'Same mobile twice?'), reason: both(`رقم الجوال نفسه لدى ${names.ar}. هل هذا مقصود؟`, `${names.en} ${alone ? 'has' : 'have'} the same mobile number. Is that right?`), keep: AS_IS }),
  'email.missing': () => ({ label: both('بلا بريد إلكتروني', 'No e-mail'), reason: both('لدى معظم الموظفين بريد إلكتروني، وهذا الصف بلا بريد.', 'Most people have an e-mail address, this row has none.'), keep: EMPTY }),
  'email.broken': ({ why, fix }) => ({ label: { ar: 'البريد يبدو خطأ', en: 'E-mail looks wrong' }, reason: why === 'at' ? { ar: 'لا توجد علامة @ في هذا البريد.', en: 'There is no @ in this e-mail address.' } : why === 'space' ? { ar: 'في هذا البريد مسافة زائدة.', en: 'There is a space in this e-mail address.' } : both('عنوان البريد هذا غير مكتمل.', 'This is not a complete e-mail address.'),
    help: both('مثال على الشكل الصحيح: name@example.com', 'It should look like name@example.com.'), keep: { ar: 'البريد صحيح كما هو', en: 'It is right as it is' }, ...(fix && { take: both(`استخدام ${fix}`, `Use ${fix}`) }) }),
  'email.twice': ({ names, alone }) => ({ label: both('بريد مكرر؟', 'Same e-mail twice?'), reason: both(`عنوان البريد نفسه لدى ${names.ar}. هل هذا مقصود؟`, `${names.en} ${alone ? 'has' : 'have'} the same e-mail address. Is that right?`), keep: AS_IS }),
  'email.domain': ({ value = '', fix = '', count: others = 0 }) => { const [now, usual] = [value, fix].map(address => address.split('@')[1]); return { label: { ar: 'البريد يبدو خطأ', en: 'E-mail looks wrong' }, reason: { ar: 'نهاية هذا البريد تختلف عن بريد بقية الزملاء.', en: 'This e-mail address ends differently from the others.' },
    help: both(`ينتهي بـ ${now}، وبقية العناوين (${others}) تنتهي بـ ${usual}.`, `It ends in ${now}. The other ${others} end in ${usual}.`), keep: { ar: 'البريد صحيح كما هو', en: 'It is right as it is' }, take: both(`استخدام ${usual}`, `Use ${usual}`) } },
  'title.missing': ({ field }) => ({ label: { ar: 'بلا مسمى', en: 'No job title' }, reason: field === 'titleAr' ? { ar: 'المسمى العربي ناقص.', en: 'The Arabic job title is missing.' } : { ar: 'المسمى الإنجليزي ناقص.', en: 'The English job title is missing.' }, help: both('لدى معظم الموظفين مسمى وظيفي.', 'Most people have one.'), keep: EMPTY }),
  'photo.missing': () => ({ label: { ar: 'بلا صورة', en: 'No photo' }, reason: { ar: 'لا توجد صورة بعد.', en: 'There is no photo yet.' }, help: both('حتى تضيف الصورة، تظهر البطاقة من دونها.', 'Until you add one, the card is made without it.'), keep: both('الاكتفاء بدون صورة', 'Leave it without a photo') }),
  'photo.unknown': () => ({ label: both('الصورة غير موجودة', 'Photo not found'), reason: both('القائمة تذكر ملف صورة لم يُضف بعد.', 'The list names a photo that has not been added.'), help: both('اسحب مجلد الصور إلى هنا.', 'Drop the folder with the photos here.') }),
  'photo.small': ({ pixels: size }) => ({ label: { ar: 'الصورة صغيرة', en: 'Photo too small' }, reason: { ar: 'هذه الصورة صغيرة على الطباعة.', en: 'This photo is too small for print.' }, keep: { ar: 'طباعتها كما هي', en: 'Print it like this' },
    ...(size && { help: both(`مقاسها ${pixels(size.has)} بكسل، والبطاقة الواضحة تحتاج إلى ${pixels(size.needs)} على الأقل.`, `It has ${size.has.join(' × ')} pixels. A sharp card needs at least ${size.needs.join(' × ')}.`) }) }),
  'words.long': () => ({ label: both('أطول من المساحة', 'Too long for its place'), reason: both('النص طويل، وتصعب قراءته على الجوال.', 'Too long, hard to read on a phone.'), help: both('اختصر النص، أو كبّر مكانه.', 'Shorten the words, or give them more room.') }),
  'logo.small': ({ pixels: size }) => ({ label: both('الشعار صغير', 'Logo too small'), reason: both('الشعار صغير، وقد لا يظهر واضحًا عند الطباعة.', 'This logo is small and may not print clearly.'),
    ...(size && { help: both(`مقاسه ${pixels(size.has)} بكسل، والمطلوب ${pixels(size.needs)} على الأقل.`, `It has ${size.has.join(' × ')} pixels and needs at least ${size.needs.join(' × ')}.`) }) }),
  'logo.busy': () => ({ label: both('للشعار خلفية', 'Logo has a background'), reason: both('تعذّر فصل الشعار عن خلفيته.', 'This logo could not be taken off its background.'), help: both('يُفضَّل ملف PNG أو SVG بخلفية شفافة.', 'A PNG or SVG with a clear background works best.') }),
  'code.small': () => ({ label: both('الرمز دقيق جدًا', 'Code too fine'), reason: both('مربعات رمز QR صغيرة وقد لا تقرؤها كل الهواتف.', 'The squares of the QR code are small, and some phones may not read them.'), help: both('كبّر الرمز، أو قلّل ما فيه.', 'Make the code larger, or put less into it.') }),
  'parts.touch': ({ parts = ['', ''], others }) => { const [ar, en] = (['ar', 'en'] as const).map(lang => parts.map(id => partName(id, lang, true))), n = others?.length ?? 1; return {
    label: both('جزآن متلامسان', 'Two parts touch'), reason: both(`تلامس بين «${ar![0]}» و«${ar![1]}».`, `${en![0]} touches ${en![1]![0]!.toLowerCase()}${en![1]!.slice(1)}.`),
    help: both(`يظهر ذلك عند ${count(n, 'موظف واحد', 'موظفين اثنين', '# موظفين', '# موظفًا')}. حرّك أحدهما أو صغّره.`, `It happens for ${n === 1 ? 'one person' : `${n} people`}. Move one of them, or make it smaller.`) } },
  'parts.overlap': () => ({ label: both('جزآن متداخلان', 'Two parts overlap'), reason: both('جزآن من التوقيع أحدهما فوق الآخر، ولا تستطيع برامج البريد عرض ذلك.', 'Two parts of the signature lie on top of each other, and mail programs cannot show that.'), help: both('حرّك أحدهما.', 'Move one of them.') }),
  'signature.long': () => ({ label: both('التوقيع طويل', 'Signature too long'), reason: both('يقبل Gmail توقيعًا من 10,000 حرف على الأكثر مع رموز التنسيق، وهذا التوقيع أطول.', 'Gmail takes at most 10,000 characters for a signature, formatting included, and this one is longer.'),
    help: both('اختر تصميمًا أبسط، أو أخفِ بعض البيانات.', 'Choose a simpler look, or leave out some details.') }),
}

/** One mistake in most of the list has one cause, so the words speak about all of them at once. */
const ALL_RIGHT = both('كلها صحيحة', 'All are right')
const ONE_CAUSE = { reason: both('يبدو أنه خطأ واحد في القائمة كلها، كعمود في غير مكانه.', 'This looks like one mistake in the whole list, such as a wrong column.'), keep: ALL_RIGHT }
const AS_THEY_ARE = both('إبقاؤها كما هي', 'Leave them as they are')
const FOR_ALL: Partial<Record<Code, (said: Said, name: Both, n: number) => Omit<Said, 'label'>>> = {
  'name.ar.letters': () => ONE_CAUSE, 'name.en.letters': () => ONE_CAUSE, 'phone.short': () => ONE_CAUSE, 'phone.long': () => ONE_CAUSE, 'phone.letter': () => ONE_CAUSE, 'email.broken': () => ONE_CAUSE,
  'phone.damaged': ({ help }) => ({ reason: both('اختصر إكسل هذه الأرقام وضاعت بقيتها.', 'Excel shortened these numbers and the rest of them is gone.'), ...(help && { help }) }),
  'phone.example': (_, name) => ({ reason: both(`أرقام ${name.ar} في هذه القائمة للتجربة، ولا تصل إلى أحد.`, `The ${name.en.toLowerCase()} numbers in this list are examples. Nobody can be reached on them.`) }),
  'name.long': (_, __, n) => ({ reason: both(`${count(n, 'اسم واحد أطول من مكانه', 'اسمان أطول من مكانهما', '# أسماء أطول من مكانها', '# اسمًا أطول من مكانه')} على البطاقة.`, `${n} names are too long for the card.`), keep: AS_THEY_ARE }),
  'name.lost': () => ({ reason: both('ضاعت أحرف هذه الأسماء حين حُفظ الملف.', 'The letters of these names were lost when the file was saved.'), help: both('احفظ القائمة بصيغة ‎.xlsx وافتحها من جديد.', 'Save the list as .xlsx and open it again.') }),
  'person.twice': () => ({ reason: both('معظم الموظفين مكتوبون أكثر من مرة.', 'Most people are in the list more than once.'), help: both('ربما لُصقت القائمة مرتين.', 'Perhaps it was pasted twice.'), keep: ALL_RIGHT }),
  'number.twice': ({ reason }) => ({ reason, help: both('ربما ليس هذا عمود الرقم الوظيفي.', 'Perhaps this column does not hold the staff numbers.'), keep: ALL_RIGHT }),
  'photo.unknown': ({ help }) => ({ reason: both('القائمة تذكر صورًا لم تُضف بعد.', 'The list names photos that have not been added yet.'), ...(help && { help }) }),
  'photo.small': () => ({ reason: both('هذه الصور صغيرة على الطباعة.', 'These photos are too small for print.'), keep: both('طباعتها كما هي', 'Print them like this') }),
  'text.long': (_, name) => ({ reason: both(`لا يتسع المكان لهذه النصوص (${name.ar}) إلا بخط صغير تصعب قراءته.`, `${name.en}: these texts only fit in letters that are too small to read.`), keep: AS_THEY_ARE }),
}

/** The heading of a remark about many, with their number behind it. «ينقصه رقم: 30» would say that number 30 is missing. */
const HEADINGS: Partial<Record<Code, Both>> = {
  'name.ar.letters': both('أسماء ليست بأحرف عربية', 'Names not in Arabic letters'), 'name.en.letters': both('أسماء ليست بأحرف إنجليزية', 'Names not in English letters'),
  'name.lost': both('أسماء ضاعت أحرفها', 'Names that lost their letters'), 'name.long': both('أسماء أطول من البطاقة', 'Names too long for the card'), 'person.twice': both('أسماء مكررة', 'Names in the list twice'),
  'number.twice': both('أرقام وظيفية مكررة', 'Staff numbers used twice'), 'phone.short': both('أرقام ناقصة', 'Numbers too short'), 'phone.long': both('أرقام أطول من اللازم', 'Numbers too long'),
  'phone.letter': both('أرقام فيها أحرف', 'Numbers with letters in them'), 'phone.damaged': both('أرقام اختصرها إكسل', 'Numbers cut short by Excel'), 'phone.example': both('أرقام للتجربة', 'Example numbers'),
  'mobile.twice': both('رقم جوال مشترك بينهم', 'Sharing one mobile number'), 'email.twice': both('بريد مشترك بينهم', 'Sharing one e-mail address'), 'email.broken': both('عناوين بريد فيها خطأ', 'E-mail addresses that look wrong'),
  'photo.unknown': both('صور غير موجودة', 'Photos not found'), 'photo.small': both('صور صغيرة', 'Photos too small'), 'text.long': both('نصوص أطول من مكانها', 'Texts too long for their place'),
}

/** What many people do not have, for one sentence about all of them. */
const LACKS: Partial<Record<Code, (field: Problem['field']) => Both>> = {
  'number.missing': () => both('رقم وظيفي', 'staff number'), 'phone.missing': () => both('رقم جوال', 'mobile number'), 'email.missing': () => both('بريد إلكتروني', 'e-mail address'), 'photo.missing': () => both('صورة', 'photo'),
  'title.missing': field => (field === 'titleAr' ? both('مسمى وظيفي بالعربية', 'job title in Arabic') : both('مسمى وظيفي بالإنجليزية', 'job title in English')),
}

/** A remark in words. people: the list, for remarks that name somebody. A remark about the whole list says how many it is about. */
export function sentence(problem: Problem, people: Person[] = []): Said {
  const others = problem.others ?? [], shown = others.slice(0, 3), more = others.length > shown.length ? ` +${others.length - shown.length}` : ''
  const named = (screen: Lang) => shown.map(id => { const person = people.find(person => person.id === id); return (person && nameOf(person, screen)) || id })
  const names = both(named('ar').join('، ') + more, named('en').join(', ') + more)
  const whole = !problem.person && !!problem.others, said = SENTENCES[problem.code]({ ...problem, n: whole ? others.length - 1 : others.length, name: FIELD_NAMES[problem.field], names, alone: others.length === 1, whole })
  if (!whole) return said
  if (problem.code === 'name.en.missing' && others.length === people.length) return { label: said.label, reason: { ar: 'في قائمتك أسماء عربية فقط، لذلك كل شيء بالعربية.', en: 'Your list has Arabic names only, so everything is made in Arabic.' } }
  if (problem.code === 'name.ar.missing' && others.length === people.length) return { label: said.label, reason: { ar: 'في قائمتك أسماء إنجليزية فقط، لذلك كل شيء بالإنجليزية.', en: 'Your list has English names only, so everything is made in English.' } }
  const all = FOR_ALL[problem.code]?.(said, FIELD_NAMES[problem.field], others.length), short = HEADINGS[problem.code] ?? said.label, label = both(`${short.ar}: ${others.length}`, `${short.en}: ${others.length}`), lack = LACKS[problem.code]?.(problem.field), n = others.length
  if (!lack) return { ...(all ?? said), label }
  return { label, ...(said.keep && { keep: said.keep }), reason: n === people.length ? both(`لا أحد في القائمة لديه ${lack.ar}.`, `Nobody in the list has a${lack.en.startsWith('e') ? 'n' : ''} ${lack.en}.`)
    : both(`${count(n, 'موظف واحد', 'موظفان', '# موظفين', '# موظفًا')} بلا ${lack.ar}، منهم ${named('ar').join(' و')}. هل هذا مقصود؟`, `${n} people have no ${lack.en}, among them ${named('en').join(', ')}. Is that right?`) }
}

/** What to send to the person who knows the answer, ready to paste into a chat. Nothing for remarks that the office has to settle itself. */
export function question(problem: Problem, person: Person): Both | undefined {
  const [ar, en] = [firstNameOf(person, 'ar'), firstNameOf(person, 'en')], said = SENTENCES[problem.code]
  const ask = (wishAr: string, wishEn: string): Both => both(`مرحبًا ${ar}، نرجو إرسال ${wishAr} شكرًا لك.`, `Hello ${en}, ${wishEn} Thank you.`)
  if (problem.field === 'number') return undefined // the office gives them out
  const which = problem.field === 'phone' ? both('رقم الهاتف المطلوب', 'phone number') : both('رقم الجوال المطلوب', 'mobile number')
  const wrong = said({ ...problem, n: 1, name: FIELD_NAMES[problem.field], names: both('', ''), alone: true }).label
  switch (problem.code) {
    case 'photo.missing': return ask('صورة شخصية لبطاقتك في الشركة، ويكفي أن تكون واضحة ومن الأمام.', 'please send me a photo of yourself for your staff card. A clear one from the front is enough.')
    case 'photo.small': return ask('صورة شخصية أكبر لبطاقتك في الشركة، فالصورة التي عندنا صغيرة على الطباعة.', 'please send me a larger photo of yourself for your staff card. The one we have is too small for print.')
    case 'name.ar.missing': return ask('اسمك مكتوبًا بالعربية لنضعه على بطاقتك في الشركة.', 'how do you write your name in Arabic? We need it for your staff card.')
    case 'name.en.missing': return ask('اسمك مكتوبًا بالإنجليزية لنضعه على بطاقتك في الشركة.', 'how do you write your name in English? We need it for your staff card.')
    case 'title.missing': return problem.field === 'titleAr' ? ask('مسماك الوظيفي بالعربية لنضعه على بطاقتك في الشركة.', 'what is your job title in Arabic? We need it for your staff card.')
      : ask('مسماك الوظيفي بالإنجليزية لنضعه على بطاقتك في الشركة.', 'what is your job title in English? We need it for your staff card.')
    case 'phone.missing': return ask(`${which.ar} في توقيع بريدك.`, `which ${which.en} should be in your e-mail signature?`)
    case 'phone.short': return ask(`${which.ar} في توقيع بريدك، فالرقم المسجل عندنا ${wrong.ar}.`, `which ${which.en} should be in your e-mail signature? The one we have is ${wrong.en.toLowerCase()}.`)
    case 'phone.long': case 'phone.letter': case 'phone.damaged': case 'phone.example':
      return ask(`${which.ar} في توقيع بريدك، فالرقم المسجل عندنا فيه خطأ.`, `which ${which.en} should be in your e-mail signature? The one we have looks wrong.`)
    case 'email.missing': return ask('عنوان البريد المطلوب في توقيعك.', 'which e-mail address should be in your signature?')
    case 'email.broken': case 'email.domain': return ask('عنوان البريد المطلوب في توقيعك، فالعنوان المسجل عندنا يبدو خطأ.', 'which e-mail address should be in your signature? The one we have looks wrong.')
    default: return undefined
  }
}

/** A colour picked by hand that could not be read where it stands. */
export const ADJUSTED = both('عُدّل اللون قليلًا حتى تسهل القراءة.', 'The colour was changed a little so that it can be read.')

/** Whether white letters can stand on the colour of the office. on: the contrast of white on it, as in palette(). */
export const whiteOn = (contrast: number): Both => (contrast >= 4.5
  ? both(`الكتابة البيضاء عليه واضحة (${contrast.toFixed(1)} إلى 1).`, `White letters on it are easy to read (${contrast.toFixed(1)} to 1).`) : { ar: 'الكتابة البيضاء عليه غير واضحة، لذلك صارت داكنة.', en: 'White letters on it are hard to read, so the letters turn dark.' })

// ---- lists and files

/** Why a file cannot be used, with its name: label says what is wrong and reason what helps. */
export const TROUBLE: Record<ListTrouble, (file: string) => Said> = {
  'old-excel': file => ({ label: both(`الملف ${file} محفوظ بصيغة إكسل القديمة (قبل 2007).`, `${file} is in the Excel format from before 2007.`), reason: both('افتحه في إكسل، واختر «حفظ باسم»، ثم الصيغة ‎.xlsx، أو انسخ الخلايا من إكسل والصقها هنا.', 'Open it in Excel, choose Save as, and pick “Excel workbook (.xlsx)”. Or copy the cells in Excel and paste them here.') }),
  locked: file => ({ label: both(`الملف ${file} محمي بكلمة مرور.`, `${file} is protected with a password.`), reason: { ar: 'افتحه في إكسل، واحفظ نسخة بلا كلمة مرور، ثم اخترها.', en: 'Open it in Excel, save a copy without the password and choose that one.' } }),
  broken: file => ({ label: both(`الملف ${file} تالف.`, `${file} is damaged.`), reason: { ar: 'افتحه في إكسل واحفظه من جديد.', en: 'Open it in Excel and save it again.' } }),
  big: file => ({ label: both(`الملف ${file} أكبر بكثير من قائمة موظفين.`, `${file} is much bigger than a staff list.`), reason: both('انسخ صفوف الموظفين وحدها والصقها هنا.', 'Copy only the rows with people and paste them here.') }),
  empty: file => ({ label: both(`لا شيء في الملف ${file}.`, `There is nothing in ${file}.`), reason: { ar: 'تكون الأسماء في عمود واحد، وكل اسم في صف.', en: 'The names must stand in one column, one name in each row.' } }),
  'not-a-list': file => ({ label: both(`الملف ${file} ليس جدولًا.`, `${file} is not a table.`), reason: { ar: 'انسخ الأسماء والصقها هنا، أو احفظ القائمة بصيغة ‎.xlsx', en: 'Copy the names and paste them here, or save the list as an Excel workbook (.xlsx).' } }),
  'no-names': file => ({ label: both(`لا توجد أسماء في الملف ${file}.`, `There are no names in ${file}.`), reason: { ar: 'تكون الأسماء في عمود واحد، وكل اسم في صف.', en: 'The names must stand in one column, one name in each row.' } }),
  photo: file => ({ label: both(`لا يستطيع هذا المتصفح فتح ${file}.`, `This browser cannot open ${file}.`), reason: { ar: 'احفظ الصورة بصيغة JPEG ثم أضفها من جديد.', en: 'Save the photo as JPEG and add it again.' } }),
  logo: file => ({ label: both(`الملف ${file} ليس صورة.`, `${file} is not a picture.`), reason: { ar: 'اختر ملفًا بصيغة SVG أو PNG أو JPEG.', en: 'Choose an SVG, PNG or JPEG file.' } }),
  'not-saved-here': file => ({ label: both(`الملف ${file} لم يُحفظ من زملاء.`, `${file} was not saved by Zumala.`), reason: { ar: 'اختر الملف الذي حفظته للمرة القادمة. ولإضافة قائمة جديدة الصقها أو افتح ملف إكسل.', en: 'Choose the file you saved for next time. To bring a new list, paste it or open the Excel file.' } }),
  newer: file => ({ label: both(`الملف ${file} محفوظ من إصدار أحدث.`, `${file} was saved by a newer version.`), reason: both('أعد تحميل الصفحة وأنت متصل بالإنترنت، ثم افتح الملف مرة أخرى.', 'Reload this page while you are online, then open the file again.') }),
}

export const LEFT_OUT: Record<LeftOut['why'], Both> = {
  'no-name': both('لا يوجد اسم في هذا الصف.', 'There is no name in this row.'),
  total: both('هذا صف المجموع.', 'This row is a total.'),
  'heading-again': both('عناوين الأعمدة مكررة هنا.', 'The headings are repeated here.'),
  'no-person': both('هذا الصف عنوان أو ملاحظة، وليس موظفًا.', 'This row is a heading or a note, not a person.'),
}

/** What tidying did while the list came in. n: phone numbers that are now written in one way. */
export const tidied = (n: number): Both => both(`وصلت قائمتك، وتوحّدت كتابة ${count(n, 'رقم جوال واحد', 'رقمي جوال', '# أرقام جوال', '# رقم جوال')}.`, `Your list is in. ${n === 1 ? '1 phone number was' : `${n} phone numbers were`} tidied.`)

/** Rows that are hidden in Excel. Somebody may have wanted that, or forgotten a filter, so the page says it and offers them: INCLUDE_HIDDEN. */
export const hiddenRows = (n: number): Both => both(`${count(n, 'صف واحد مخفي في إكسل، فلم يُنقل', 'صفّان مخفيّان في إكسل، فلم يُنقلا', '# صفوف مخفية في إكسل، فلم تُنقل', '# صفًا مخفيًا في إكسل، فلم تُنقل')}.`, `${n === 1 ? 'One row is hidden in Excel and was' : `${n} rows are hidden in Excel and were`} left out.`)
export const INCLUDE_HIDDEN = both('إضافة الصفوف المخفية', 'Include hidden rows')

/** Letters that another program had garbled, and that are right again. n: cells. */
export const mendedIn = (n: number): Both => both(`صُحّحت حروف مشوّهة في ${count(n, 'خلية واحدة', 'خليتين', '# خلايا', '# خلية')}.`, `Garbled letters in ${n} ${n === 1 ? 'cell' : 'cells'} were put right.`)

/** What is different since the last download, beside the name. */
export const changedIn = (fields: Changed['what']): Both => {
  const names: Partial<Record<Changed['what'][number], Both>> = { new: { ar: 'جديد', en: 'new' }, languages: both('لغة أخرى', 'other languages'), letters: both('خط آخر على البطاقة', 'other letters on the card'), titleAr: { ar: 'مسمى جديد', en: 'new job title' }, titleEn: { ar: 'مسمى جديد', en: 'new job title' }, nameAr: both('اسم جديد', 'new name'), nameEn: both('اسم جديد', 'new name'),
    number: both('رقم وظيفي جديد', 'new staff number'), mobile: both('جوال جديد', 'new mobile number'), phone: both('هاتف جديد', 'new phone number'), ext: both('تحويلة جديدة', 'new extension'), email: both('بريد جديد', 'new e-mail'),
    photo: both('صورة جديدة', 'new photo'), deptAr: both('إدارة جديدة', 'new department'), deptEn: both('إدارة جديدة', 'new department') }
  const said = [...new Map(fields.map(field => [names[field]!.en, names[field]!])).values()]
  return both(said.map(({ ar }) => ar).join('، '), said.map(({ en }) => en).join(', '))
}

/** "in 60 days". An occasion that has begun is said without a number. */
export const inDays = (n: number): Both => (n < 0 ? both('هذه الأيام', 'now') : n === 0 ? both('اليوم', 'today') : n === 1 ? both('غدًا', 'tomorrow') : both(count(n, '', 'بعد يومين', 'بعد # أيام', 'بعد # يومًا'), `in ${n} days`))
export const MOON = { ar: 'موعد متوقع، والعبرة برؤية الهلال.', en: 'Expected date. The sighting of the moon decides.' }
/** "Next: Founding Day, in 60 days" */
export const nextOccasion = ({ day, inDays: n }: Pick<Coming, 'day' | 'inDays'>): Both => both(`المناسبة القادمة: ${DAYS[day].name.ar}، ${inDays(n).ar}`, `Next: ${DAYS[day].name.en}, ${inDays(n).en}`)

// ---- what goes out

type FileName = Kind | 'contact' | 'pictures' | Part | 'page' | 'cards' | 'certificates' | 'forColleagues' | 'forPrinter' | 'forChat' | 'forNextTime' | 'toHandOver'
/** Names of files and folders. */
export const FILE_NAMES: Record<Lang, Record<FileName, string>> = {
  ar: { signature: 'التوقيع', card: 'بطاقة الموظف', greeting: 'التهنئة', certificate: 'الشهادة', poster: 'لوحة الفريق', contact: 'جهة الاتصال', pictures: 'الصور', front: 'الوجه', back: 'الظهر', square: 'مربعة', upright: 'طولية',
    page: 'صفحة الموظفين', cards: 'بطاقات الموظفين', certificates: 'الشهادات', forColleagues: 'لزملائك', forPrinter: 'للمطبعة', forChat: 'لواتساب', toHandOver: 'للتسليم', forNextTime: 'للمرة القادمة' },
  en: { signature: 'Signature', card: 'Staff card', greeting: 'Greeting', certificate: 'Certificate', poster: 'Team poster', contact: 'Contact', pictures: 'Pictures', front: 'front', back: 'back', square: 'square', upright: 'upright',
    page: 'Staff page', cards: 'Staff cards', certificates: 'Certificates', forColleagues: 'For your colleagues', forPrinter: 'For the print shop', forChat: 'For WhatsApp', toHandOver: 'To hand over', forNextTime: 'For next time' },
}

/** The message for the whole office. The link is the one thing that only the sender knows. In a second download the signature is often the old one: then the message speaks about the greeting alone, and nobody pastes a signature again for nothing. */
export function messageForAll(greeting?: Coming['day'], signature = true): Both {
  const day = greeting && DAYS[greeting].name, sign = signature || !day
  const ready = sign ? both(`توقيع البريد الجديد ${day ? `وتهنئة ${day.ar} جاهزان` : 'جاهز'}`, `Your new e-mail signature ${day ? `and your ${day.en} greeting are` : 'is'}`) : both(`تهنئة ${day.ar} جاهزة`, `Your ${day.en} greeting is`)
  const steps = sign ? day ? both('واختاروا الاسم، ثم انسخوا التوقيع واحفظوا التهنئة', 'choose your name, copy your signature and save your greeting') : both('واختاروا الاسم، ثم انسخوا التوقيع', 'choose your name and copy your signature') : both('واختاروا الاسم، ثم احفظوا التهنئة', 'choose your name and save your greeting')
  return both(
    `الزملاء والزميلات الكرام،\nالسلام عليكم ورحمة الله وبركاته،\n${ready.ar} لكل واحد منكم.\nافتحوا صفحة الموظفين، ${steps.ar}:\n[الصق رابط المجلد هنا]\nومن وجد خطأ في بياناته فليردّ على هذه الرسالة.`,
    `Hello everyone,\n${ready.en} ready.\nOpen the staff page, ${steps.en}:\n[paste the link to the folder here]\nIf one of your details is wrong, reply to this message.`)
}
/** The message for one person: the lines above the signature. */
export const messageLines = (person: Person): Record<Lang, string[]> => ({
  ar: [`أهلًا ${firstNameOf(person, 'ar')}،`, 'توقيعك الجديد تحت الخط: يُحدَّد ويُنسخ، ثم يُلصق في خانة التوقيع في برنامج البريد.', 'وإن كان فيه خطأ فيكفي الرد على هذه الرسالة.'],
  en: [`Hello ${firstNameOf(person, 'en')},`, 'Your new e-mail signature is below the line. Select it, copy it and paste it into the signature box of your mail program.', 'Is something wrong in it? A short reply is enough.'],
})
export const MESSAGE_SUBJECT = { ar: 'توقيع بريدك الجديد', en: 'Your new e-mail signature' }

/** What is being made right now: "Staff card 18 of 30". */
export const making = ({ what, done, all }: { what: 'signature' | 'folder' | 'card' | 'greeting' | 'certificate' | 'page'; done: number; all: number }): Both => {
  const [ar, en] = ({ signature: ['التوقيع', 'Signature'], folder: ['المجلد', 'Folder'], card: ['البطاقة', 'Staff card'], greeting: ['التهنئة', 'Greeting'], certificate: ['الشهادة', 'Certificate'], page: ['الموظف', 'Colleague'] } as const)[what]
  return both(`${ar} ${done} من ${all}`, `${en} ${done} of ${all}`)
}

/** The page that every colleague opens. */
export const EVERYONE = {
  title: both('توقيع بريدك', 'your e-mail signature'),
  find: { ar: 'ابحث عن اسمك', en: 'Find your name' },
  promise: both('وستجد توقيع بريدك وتهنئتك.', 'Then copy your e-mail signature and save your greeting.'),
  search: { ar: 'اسمك', en: 'Your name' },
  tryAgain: { ar: 'جرّب كتابة أخرى، أو الحروف الأولى فقط.', en: 'Try another spelling, or only the first letters.' },
  missing: { ar: 'اسمك غير موجود؟', en: 'Is your name missing?' },
  write: both('اكتبه بنفسك على التهنئة', 'Write it on the greeting yourself'),
  safe: { ar: 'في هذه الصفحة الأسماء والمسميات الوظيفية وعناوين بريد العمل، وليست فيها أرقام الجوال.', en: 'This page holds names, job titles and work e-mail addresses. Mobile numbers are not on it.' },
  safeIn: { ar: 'في هذه الصفحة أرقام جوال جميع الزملاء، فنرجو عدم تمريرها إلى أحد.', en: 'This page holds the mobile numbers of all colleagues. Please do not pass it on.' },
  back: { ar: 'كل الأسماء', en: 'All names' },
  mobile: { ar: 'رقم جوالك', en: 'Your mobile number' },
  mobileHint: { ar: 'يمكن تركه فارغًا، وهو لا يغادر هذا الجهاز.', en: 'You may leave it empty. It stays on this device.' },
  mobileHintIn: { ar: 'من قائمة الموظفين. يمكن تغييره أو تركه فارغًا.', en: 'From the staff list. You may change it or leave it empty.' },
  wrong: { ar: 'هل في البيانات خطأ آخر؟', en: 'Is another detail wrong?' },
  subject: { ar: 'بياناتي في صفحة الموظفين', en: 'My details on the staff page' },
  signature: { ar: 'توقيعك', en: 'Your signature' },
  copy: { ar: 'نسخ التوقيع', en: 'Copy signature' },
  copied: { ar: 'تم النسخ', en: 'Copied' },
  said: { ar: 'نُسخ التوقيع، وبقي لصقه في برنامج البريد.', en: 'The signature is copied. Now paste it into your mail program.' },
  notCopied: { ar: 'لم يسمح المتصفح بالنسخ. حدّد النص وانسخه بنفسك.', en: 'The browser did not allow copying. Select the text and copy it yourself.' },
  logo: both('الشعار والصور لا تُنسخ مع التوقيع. احفظ الشعار من هنا، ثم أدرجه كصورة في مكانه.', 'Pictures are not copied with the signature. Save the logo here, then insert it as a picture in its place.'),
  saveLogo: both('حفظ الشعار', 'Save logo'),
  photo: both('المربع الرمادي مكان صورتك. الصورة نفسها ليست في هذه الصفحة، بل تظهر في رسائلك.', 'The grey field is the place of your photo. The photo itself is not on this page, but in your mails.'),
  where: { ar: 'لصقه في برنامج البريد', en: 'Paste it into your mail program' },
  plainText: { ar: 'نسخ كنص عادي', en: 'Copy as plain text' },
  saveContact: both('حفظ جهة الاتصال', 'Save contact'),
  greeting: both('تهنئتك', 'Your greeting'),
  shape: { ar: 'المقاس', en: 'Shape' },
  square: { ar: 'للمحادثة', en: 'For a chat' },
  upright: { ar: 'للحالة', en: 'For a status' },
  share: { ar: 'مشاركة', en: 'Share' },
  save: { ar: 'حفظ الصورة', en: 'Save picture' },
  saved: { ar: 'ابحث عن الصورة في مجلد التنزيلات.', en: 'Look for the picture in your Downloads folder.' },
  noGreeting: { ar: 'لا توجد تهنئة في هذه الصفحة.', en: 'There is no greeting on this page.' },
  foot: { ar: 'كل ما في هذه الصفحة يجري على جهازك، ولا يُرسل منها شيء.', en: 'Everything on this page happens on your device. Nothing is sent.' },
  old: { ar: 'متصفحك قديم ولا يمكنه عرض هذه الصفحة. حدّث جهازك، أو افتح الرابط من جهاز آخر.', en: 'This browser is too old to show this page. Please update your device, or open the link on another one.' },
  plain: { ar: 'افتح هذا الملف في متصفح الإنترنت. على الكمبيوتر: نزّله ثم انقر عليه مرتين. وعلى الجوال: افتح رابط الصفحة لا الملف المحفوظ.', en: 'Open this file in a web browser. On a computer, download it and then double-click it. On a phone, open the link to the page, not a saved file.' },
} satisfies Record<string, Both>

export const noName = (words: string): Both => both(`لا يوجد اسم فيه «${words}»`, `No name with “${words}”`)
export const namesFound = (n: number): Both => both(`النتائج: ${count(n, 'اسم واحد', 'اسمان', '# أسماء', '# اسمًا')}`, `${n === 1 ? '1 name' : `${n} names`} found`)
export const colleagues = (n: number): Both => both(count(n, 'موظف واحد', 'موظفان', '# موظفين', '# موظفًا'), n === 1 ? '1 colleague' : `${n} colleagues`)
export const writeTo = (person: Person): Both => both(`مراسلة ${firstNameOf(person, 'ar')}`, `Write to ${firstNameOf(person, 'en')}`)

/** Where the signature goes. The words of the menus are the ones that the help pages of these programs show. Nobody has tried them in the programs yet. */
export const PROGRAMS: { id: 'outlook' | 'gmail' | 'apple' | 'phone'; name: Both; steps: Both[]; note?: Both }[] = [
  { id: 'outlook', name: { ar: 'Outlook', en: 'Outlook' }, steps: [{ ar: 'من إعدادات إلى الحسابات ثم تواقيع.', en: 'Open Settings, then Accounts, then Signatures.' }, { ar: 'إضافة توقيع، ثم اللصق في المربع الفارغ.', en: 'Add a signature and paste into the empty box.' }, { ar: 'اختياره للرسائل الجديدة، ثم حفظ.', en: 'Choose it for new messages and save.' }], note: { ar: 'في Outlook الأقدم على ويندوز: من رسالة جديدة «الرسالة»، ثم «توقيع»، ثم «تواقيع».', en: 'Older Outlook for Windows: in a new message choose Message, Signature, Signatures.' } },
  { id: 'gmail', name: { ar: 'Gmail', en: 'Gmail' }, steps: [{ ar: 'من رمز الإعدادات إلى عرض جميع الإعدادات.', en: 'Open Settings, then See all settings.' }, { ar: 'في قسم التوقيع: إنشاء توقيع، ثم اللصق في المربع.', en: 'Go down to Signature, create one and paste into the box.' }, { ar: 'زر حفظ التغييرات في أسفل الصفحة.', en: 'Press Save Changes at the bottom of the page.' }] },
  { id: 'apple', name: { ar: 'Apple Mail', en: 'Apple Mail' }, steps: [{ ar: 'من البريد إلى الإعدادات ثم التوقيعات.', en: 'Open Mail, then Settings, then Signatures.' }, { ar: 'إضافة توقيع بزر الزائد، ثم اللصق مكان النص الموجود.', en: 'Add a signature with the plus button and paste over its text.' }, { ar: 'إلغاء مطابقة الخط الافتراضي للرسالة دومًا.', en: 'Switch off Always match my default message font.' }] },
  { id: 'phone', name: { ar: 'الجوال', en: 'Phone' }, steps: [{ ar: 'يُضبط التوقيع على الكمبيوتر أولًا.', en: 'Set it up on your computer first.' }, { ar: 'ثم يستخدمه تطبيق Gmail في الجوال، ما لم يكن للتطبيق توقيع خاص.', en: 'The Gmail app then uses it too, unless it has a signature of its own.' }], note: { ar: 'وتطبيقات البريد الأخرى كثيرًا ما تحتفظ بالكلام وحده، ولها:', en: 'Other mail apps often keep only the words. For them:' } },
]
