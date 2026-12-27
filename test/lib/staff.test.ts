// Work on the list, and what goes to the people: finding, adding, a new list over the old one, and only what is new since the last time.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { contactCard } from '../../src/lib/contact.ts'
import { contactsFile, detailsFor, isWebFolder, pagesOf, type Job } from '../../src/lib/handover.ts'
import { forPerson } from '../../src/lib/design.ts'
import { layout } from '../../src/lib/layout.ts'
import { packageName } from '../../src/lib/package.ts'
import { detailsOf, firstNameOf, nameOf, type Person } from '../../src/lib/person.ts'
import { SAMPLE_OFFICE, SAMPLE_PEOPLE } from '../files/thirty.ts'
import { changedIn, hiddenRows, making, mendedIn, messageForAll, tidied } from '../../src/lib/say.ts'
import { designsOf, START, type Settings } from '../../src/lib/settings.ts'
import { messageFor, signatureOf, type Signature } from '../../src/lib/signature.ts'
import {
  byName, changedSince, find, givenNow, givenTo, lookMarks, newId, newSince, nextNumber, PIECES, takeOver, tidyCount, webFrom, type Given,
} from '../../src/lib/staff.ts'
import { paper } from './kit.ts'

const DAY = '2026-12-24', names = (people: Person[]) => people.map(({ id }) => id)

test('search finds a person by part of a name, a job title, a number or an address, in any spelling', () => {
  const cases: [string, string[]][] = [
    ['huda', ['p2']],
    ['هدي', ['p2']],
    ['0102', ['p2']],
    ['huda al war', ['p2']],
    ['الورّاق', ['p2']],
    ['huda@', ['p2']],
    ['٠١٠٢', ['p2']],
    ['nobody', []],
  ]
  for (const [words, ids] of cases) assert.deepEqual(names(find(SAMPLE_PEOPLE, words)), ids, words)
  assert.equal(find(SAMPLE_PEOPLE, '  ').length, SAMPLE_PEOPLE.length)
  assert.ok(find(SAMPLE_PEOPLE, 'rigger').length > 1)
  const [{ mobile } = { mobile: '' }] = SAMPLE_PEOPLE
  assert.deepEqual(names(find(SAMPLE_PEOPLE, mobile!.slice(-8))), ['p1'], 'the way somebody reads a number out')
  const people = [
    ['سارة المنصور', 'Sarah Almansour'],
    ['أ. ريم القاضي', 'Reem Al-Qadi'],
    ['د. أحمد الصفار', 'Dr. Ahmed Al-Saffar'],
    ['بدر الطحان', 'Eng. Bader Al-Tahhan'],
  ].map(([nameAr, nameEn], i): Person =>
    ({ id: String(i), nameAr: nameAr!, nameEn: nameEn! }))
  assert.deepEqual(byName(people, 'ar').map(({ id }) => id).join(''), '2310', 'a title in front of a name does not change its place')
  assert.deepEqual(byName(people, 'en').map(({ id }) => id).join(''), '2310')
})

test('how somebody is called: in the language of the screen, in the other one, or by what is known', () => {
  const huda = { id: 'a', nameAr: 'هدى الوراق', nameEn: 'Huda Al-Warraq' }, shafiq = { id: 'b', nameEn: 'Dr. Shafiq Mondal' }
  assert.deepEqual(
    [
      nameOf(huda),
      nameOf(huda, 'en'),
      nameOf(shafiq),
      nameOf({ id: 'c', email: 'info@example.com', number: '7' }),
      nameOf({ id: 'd', number: '7' }),
      nameOf({ id: 'e' }),
    ],
    ['هدى الوراق', 'Huda Al-Warraq', 'Dr. Shafiq Mondal', 'info@example.com', '7', ''])
  assert.deepEqual(
    [firstNameOf(huda), firstNameOf(huda, 'en'), firstNameOf({ id: 'f', nameAr: 'عبد الرحمن الشرباتي' }), firstNameOf({ id: 'e' })],
    ['هدى', 'Huda', 'عبد الرحمن', ''])
})

test('the next free staff number is written like the others', () => {
  const after = (...numbers: string[]) => nextNumber(numbers.map((number, i) => ({ id: `p${i}`, number })))
  assert.deepEqual(
    [nextNumber(SAMPLE_PEOPLE), after('HR-06', 'HR-07', '1'), after('9'), after('099', '100'), after('A', ''), after()],
    ['0131', 'HR-08', '10', '101', '', ''])
})

test('a staff number that Excel cut short is nobody’s number', () => {
  const huda: Person = { id: 'p1', nameAr: 'هدى الوراق', number: '1E+07', photo: 'huda.jpg' }
  const majed: Person = { id: 'p1', nameAr: 'ماجد السقا', number: '1E+07' }
  assert.equal(nextNumber([huda, { ...majed, number: '0102' }]), '0103')
  assert.equal(nextNumber([huda, majed]), '')
  const [next] = takeOver([majed], [huda])
  assert.deepEqual(next, { ...majed, id: next!.id }, 'Majed does not get the photo of Huda')
})

test('the web address follows from the e-mail addresses, but never from private ones', () => {
  const of = (...emails: string[]) => webFrom(emails.map((email, i) => ({ id: `p${i}`, email })))
  assert.equal(webFrom(SAMPLE_PEOPLE), 'example.com')
  assert.deepEqual(
    [
      of('a@gmail.com', 'b@gmail.com'),
      of('a@example.com', 'b@example.org'),
      of('a@Example.COM', 'b@example.com', 'c@gmail.com'),
      of('x'),
      of(),
    ],
    [undefined, undefined, 'example.com', undefined, undefined])
})

test('how many numbers were tidied, in words', () => {
  assert.equal(
    tidyCount([{ id: 'a', mobile: '0522000967' }, { id: 'b', mobile: '+966 52 200 0967' }, { id: 'c', phone: '00966522000967' }], 'SA'),
    2)
  assert.equal(tidyCount(SAMPLE_PEOPLE, 'SA'), 0)
  assert.equal(tidied(1).en, 'Your list is in. 1 phone number was tidied.')
  assert.match(tidied(12).ar, /12 رقم جوال/)
})

test('what the page says about rows that Excel hides, and about letters that were garbled', () => {
  assert.deepEqual([1, 3].map(n => hiddenRows(n).en), [
    'One row is hidden in Excel and was left out.', '3 rows are hidden in Excel and were left out.',
  ])
  assert.deepEqual([1, 2, 3, 12, 100].map(n => hiddenRows(n).ar), [
    'صف واحد مخفي في إكسل، فلم يُنقل.', 'صفّان مخفيّان في إكسل، فلم يُنقلا.', '3 صفوف مخفية في إكسل، فلم تُنقل.',
    '12 صفًا مخفيًا في إكسل، فلم تُنقل.', '100 صف مخفي في إكسل، فلم تُنقل.',
  ])
  assert.deepEqual([1, 4].map(n => mendedIn(n).en), [
    'Garbled letters in 1 cell were put right.', 'Garbled letters in 4 cells were put right.',
  ])
  assert.deepEqual([1, 2, 4, 30].map(n => mendedIn(n).ar), [
    'صُحّحت حروف مشوّهة في خلية واحدة.', 'صُحّحت حروف مشوّهة في خليتين.', 'صُحّحت حروف مشوّهة في 4 خلايا.',
    'صُحّحت حروف مشوّهة في 30 خلية.',
  ])
})

test('a new list over the old one: the same people keep their photo, their languages and what was called right', () => {
  const [waleed, huda, majed] = SAMPLE_PEOPLE as [Person, Person, Person]
  const before: Person[] = [
    waleed,
    { ...huda, photo: 'mine.jpg', version: 'ar', right: { 'phone.short': '1' }, short: { nameEn: 'Huda' }, smaller: true },
    majed,
  ]
  const plain = ({ photo, ...person }: Person, id: string): Person => ({ ...person, id })
  const next = takeOver(
    [
      { id: 'p1', nameEn: 'Somebody New', number: '0900' },
      { ...plain(huda, 'p2'), titleEn: 'Managing Director' },
      { ...plain(huda, 'p3'), number: '0950', email: 'x@example.com' },
      plain(majed, 'p4'),
    ],
    before)
  assert.deepEqual([next[1]!.id, next[3]!.id], ['p2', 'p3'])
  assert.deepEqual(
    [next[1]!.photo, next[1]!.version, next[1]!.right, next[1]!.short, next[1]!.smaller, next[1]!.titleEn],
    ['mine.jpg', 'ar', { 'phone.short': '1' }, { nameEn: 'Huda' }, true, 'Managing Director'])
  assert.equal(next[2]!.photo, undefined, 'a second person with the same name is somebody else')
  const [married] = takeOver([{ ...plain(huda, 'x'), nameEn: 'Huda Al-Saffar' }], before)
  assert.deepEqual([married!.id, married!.photo, married!.short], ['p2', 'mine.jpg', undefined], 'a new name needs no old short form')
})

test('a staff number that two people of the old list share says nothing about who is who', () => {
  const before: Person[] = [
    { id: 'p1', nameEn: 'Huda Al-Warraq', number: '0101', photo: 'photo-1' }, { id: 'p2', nameEn: 'Khalid Al-Haddad', number: '0101' },
  ]
  const [reem, khalid] = takeOver(
    [{ id: 'p1', nameEn: 'Reem Al-Kayyal', number: '0101' }, { id: 'p2', nameEn: 'khalid al-haddad', number: '0101' }],
    before)
  assert.ok(!['p1', 'p2'].includes(reem!.id), 'somebody new does not get the photo of Huda')
  assert.deepEqual([reem!.photo, khalid!.id], [undefined, 'p2'])
})

test('somebody new gets an id that nobody ever had, because ticks and downloads remember people by it', () => {
  const [waleed, huda, majed] = SAMPLE_PEOPLE as [Person, Person, Person]
  const list = takeOver([{ id: 'p1', nameEn: 'Lama' }, { id: 'p2', nameEn: 'Omar' }, waleed], [waleed, majed]) // Huda has left
  const more: Person = { id: newId(list), nameEn: 'Reem' }, last: Person = { id: newId([...list, more]), nameEn: 'Sami' }
  const ids = [...list, more, last].map(({ id }) => id)
  assert.ok(ids.includes(waleed.id) && ![huda.id, majed.id].some(id => ids.includes(id)), ids.join())
  assert.equal(new Set(ids).size, 5)
  assert.ok(ids.every(id => /^p\d{1,15}$/.test(id)), 'a saved file takes this form only')
  assert.equal(newId([{ id: 'p5000000000000' }]), 'p5000000000001', 'also when the clock of this computer was wrong')
  assert.match(newId([{ id: 'somebody' }]), /^p\d+$/)
})

test('since the last download: who is new, and what is different', () => {
  assert.deepEqual(changedSince(SAMPLE_PEOPLE, SAMPLE_PEOPLE), [])
  const now = SAMPLE_PEOPLE.map(person =>
    (person.id === 'p2' ? { ...person, titleEn: 'Managing Director', titleAr: 'المديرة العامة' }
      : person.id === 'p3' ? { ...person, right: { x: 'y' } }
      : person.id === 'p4' ? { ...person, nameEn: ` ${person.nameEn} ` }
      : person))
    .concat({ id: 'p31', nameEn: 'Somebody New' })
    .slice(1)
  const changed = changedSince(now, SAMPLE_PEOPLE)
  assert.deepEqual(
    changed.map(({ person, what }) => [person.id, ...what]),
    [['p2', 'titleAr', 'titleEn'], ['p31', 'new']],
    'whoever left, and a space more or less, need no new card')
  assert.deepEqual(changed.map(({ what }) => changedIn(what)), [{ ar: 'مسمى جديد', en: 'new job title' }, { ar: 'جديد', en: 'new' }])
  assert.deepEqual(
    changedSince(
      SAMPLE_PEOPLE.map(person => (person.id === 'p2' ? { ...person, short: { nameEn: 'Huda' } } : person)),
      SAMPLE_PEOPLE).map(({ what }) => what),
    [['nameEn']])
})

test('since the last download: who needs which piece again', () => {
  const people = SAMPLE_PEOPLE, all = people.map(({ id }) => id), front = 'card.weave.front'
  const job = (settings = START, now = people, office = SAMPLE_OFFICE, day = DAY) => ({
    people: now,
    office,
    designs: designsOf(settings, office, now, day),
  })
  const given = givenNow(job(), PIECES, {}, DAY)
  const again = (...now: Parameters<typeof job>) => {
    const { signature, card, greeting } = newSince(job(...now), given)
    return [signature, card, greeting].map(ids => (ids.length === now[1]?.length || ids.length === all.length ? 'all' : ids.join(' ')))
  }
  const with2 = (more: Partial<Person>) => people.map(person => (person.id === 'p2' ? { ...person, ...more } : person))

  assert.deepEqual(again(structuredClone(START), structuredClone(people)), ['', '', ''], 'nothing has changed, so nothing is needed')
  assert.deepEqual(again({ ...START, certificate: { ...START.certificate, people: ['p2'] } }), ['', '', ''], 'a certificate is for a few')
  assert.deepEqual(again({ ...START, changes: { [front]: {} } }), ['', '', ''], 'a change that was taken back')
  assert.deepEqual(again({ ...START, changes: { [front]: { nameAr: { scale: 1.1 } } } }), ['', 'all', ''])
  assert.deepEqual(again({ ...START, colour: '#b3203d' }), ['all', 'all', 'all'], 'with another colour everybody needs everything again')
  const scene = { ...START, greeting: { ...START.greeting, look: 'scene' } }
  assert.deepEqual(again(scene), ['', '', 'all'])
  assert.deepEqual(
    newSince(job({ ...scene, colour: '#b3203d' }), givenNow(job(scene), PIECES, {}, DAY)).greeting,
    [],
    'but the scene has the colours of the day')
  const wearing = (letters?: 'hand' | 'kufi') => ({ ...START, greeting: { ...START.greeting, letters } })
  assert.deepEqual([again(wearing()), again(wearing('hand')), again(wearing('kufi'))], [['', '', ''], ['', '', 'all'], ['', '', 'all']], 'other letters')
  assert.equal(
    new Set([wearing(), wearing('hand'), wearing('kufi')].map(now => lookMarks(job(now).designs, SAMPLE_OFFICE).greeting)).size, 3)
  const { designs } = job(), square = designs.find(({ part }) => part === 'square')!
  assert.deepEqual(
    lookMarks([...designs, { ...square, part: 'chat', h: 1350 }], SAMPLE_OFFICE),
    lookMarks(designs, SAMPLE_OFFICE),
    'another size of the same greeting')
  assert.deepEqual(
    again(START, people, SAMPLE_OFFICE, '2027-03-01'),
    ['', '', 'all'],
    'the next occasion: a new greeting for everybody, but nobody has to print a card')
  assert.deepEqual(
    again(START, people, { ...SAMPLE_OFFICE, officePhone: '+966 00 123 4599' }),
    ['', 'all', ''],
    'the office phone stands on the back of the card only')
  const folder = { ...SAMPLE_OFFICE, pictureFolder: 'https://www.example.com/mail' }
  const withLogo = { ...START, changes: { 'signature.weave': { logo: { hidden: false } } } }
  assert.deepEqual(again(START, people, folder), ['', '', ''], 'a signature without a picture needs no folder for pictures')
  assert.deepEqual(
    newSince(job(withLogo, people, folder), givenNow(job(withLogo), PIECES, {}, DAY)).signature,
    all,
    'but the logo in a signature has another address now')
  assert.deepEqual(again(START, with2({ mobile: '+966 00 123 4599' })), ['p2', '', ''], 'a new mobile number is on the signature only')
  assert.deepEqual(again(START, with2({ titleEn: 'Director', titleAr: 'مديرة' })), ['p2', 'p2', 'p2'])
  assert.deepEqual(again(START, with2({ version: 'en' })), ['p2', 'p2', 'p2'])
  assert.deepEqual(again(START, with2({ smaller: true })), ['', 'p2', ''])
  assert.deepEqual(again(START, [...people, { id: 'p31', nameAr: 'أمل الزجاج', nameEn: 'Amal Al-Zajjaj' }]), ['p31', 'p31', 'p31'])
  assert.deepEqual(
    changedSince(with2({ version: 'en', smaller: true }), people).map(({ what }) => changedIn(what).en),
    ['other languages, other letters on the card'])

  // in March: two are new, and only the greetings are taken
  const grown = [...people, { id: 'p31', nameAr: 'أمل الزجاج' }]
  const march = job(START, grown, SAMPLE_OFFICE, '2027-03-01')
  const later = givenNow(march, ['greeting'], given, '2027-03-01')
  assert.deepEqual(
    newSince(march, later),
    { signature: ['p31'], card: ['p31'], greeting: [] },
    'whoever has no card yet is not forgotten because of a greeting')
  assert.deepEqual([later.card!.day, later.greeting!.day], [DAY, '2027-03-01'])
  assert.deepEqual(newSince(march, {}).card.length, 31, 'what never went out is new for everybody')
})

test('a new mobile number asks for a new card only when the code on its back holds the contact, and the signature shows the number', () => {
  const needed = (card: Settings['card'], changes: Settings['changes'] = {}): string[] => {
    const settings = { ...START, card, changes }, job = { people: SAMPLE_PEOPLE, office: SAMPLE_OFFICE, designs: designsOf(settings, SAMPLE_OFFICE, SAMPLE_PEOPLE, DAY) }
    const people = SAMPLE_PEOPLE.map(person => (person.id === 'p2' ? { ...person, mobile: '+966 00 123 9999' } : person))
    return newSince({ ...job, people }, givenNow(job, PIECES, {}, DAY)).card
  }
  assert.deepEqual([needed({ look: 'weave' }), needed({ look: 'weave', code: 'web' }), needed({ look: 'weave', code: 'contact' })], [[], [], ['p2']])
  assert.deepEqual(needed({ look: 'weave', code: 'contact' }, { 'signature.weave': { mobile: { hidden: true } } }), [])
})

test('what went out is only remembered for whoever is still in the list', () => {
  const [huda, ziad] = SAMPLE_PEOPLE as [Person, Person], then = [huda, ziad]
  const given: Given = { card: { day: DAY, people: then, look: 1 }, greeting: { day: DAY, people: [ziad], look: 2 } }
  assert.deepEqual(givenTo(then, given), given)
  assert.deepEqual(givenTo([{ ...huda, nameEn: 'Huda Hill' }], given), { card: { day: DAY, people: [huda], look: 1 } })
  assert.equal(givenTo([{ id: 'p99', nameEn: 'Sara Al-Own' }], given), undefined, 'the list of another company knows nothing of this one')
  assert.equal(givenTo(then), undefined)
})

// ---- to the people

const job: Job = {
  people: SAMPLE_PEOPLE,
  office: SAMPLE_OFFICE,
  designs: designsOf(START, SAMPLE_OFFICE, SAMPLE_PEOPLE, DAY),
  pictures: new Map(),
  kit: paper,
  language: 'ar',
}
test('one message per person: hello, what to do, and below the line the signature', () => {
  const signature = (person: Person) =>
    signatureOf(layout(job.designs[0]!, detailsOf(person, SAMPLE_OFFICE), paper), () => undefined) as Signature
  for (const person of SAMPLE_PEOPLE) for (const language of ['ar', 'en'] as const) {
    const made = signature(person), { subject, html, text } = messageFor(person, made, language)
    assert.ok(html.endsWith(made.html) && html.includes('<hr>') && text.includes(`--\n${made.text}`), person.nameEn)
    assert.match(subject, language === 'ar' ? /[\u0600-\u06FF]/ : /signature/)
    assert.doesNotMatch(html + text, /undefined|null/)
  }
  const evil: Person = { id: 'x', nameEn: '<b>x</b>', version: 'en' }, { html, subject } = messageFor(evil, signature(evil), 'ar')
  assert.ok(html.includes('Hello &lt;b&gt;') && !html.includes('<b>'))
  assert.equal(subject, 'Your new e-mail signature', 'somebody whose pieces are in English gets an English message')
})

test('the message for the whole office names the greeting only when there is one', () => {
  assert.match(messageForAll('ramadan').en, /your Ramadan greeting/)
  assert.match(
    messageForAll('ramadan').ar,
    /^الزملاء والزميلات الكرام،\nالسلام عليكم ورحمة الله وبركاته،\nتوقيع البريد الجديد وتهنئة رمضان/)
  assert.doesNotMatch(messageForAll().en, /greeting/)
})

test('the message of a second download speaks about the greeting alone when the signature is the old one', () => {
  for (const day of ['ramadan', 'founding', 'fitr', 'adha', 'national'] as const) {
    const { ar, en } = messageForAll(day, false)
    assert.doesNotMatch(en, /signature/)
    assert.doesNotMatch(ar, /التوقيع|توقيع/)
    assert.match(en, /^Hello everyone,\nYour .+ greeting is ready\.\nOpen the staff page, choose your name and save your greeting:\n\[/)
    assert.match(ar, /\nتهنئة .+ جاهزة لكل واحد منكم\.\nافتحوا صفحة الموظفين، واختاروا الاسم، ثم احفظوا التهنئة:\n\[/)
  }
  assert.equal(messageForAll('fitr', false).ar.split('\n')[2], 'تهنئة عيد الفطر جاهزة لكل واحد منكم.')
  assert.deepEqual(messageForAll(undefined, false), messageForAll(), 'without a greeting there is nothing else to speak about')
  for (const message of [messageForAll(), messageForAll('adha'), messageForAll('adha', false)]) {
    assert.doesNotMatch(message.en + message.ar, /minute|دقيق/, 'nobody has measured how long it takes')
  }
})

test('who gets which page: one back for all, both shapes of a greeting, and a certificate only for those who earned one', () => {
  const designs = designsOf({ ...START, certificate: { ...START.certificate, people: ['p2'] } }, SAMPLE_OFFICE, SAMPLE_PEOPLE, DAY)
  const of = (person: Person) => pagesOf(person, { designs, office: SAMPLE_OFFICE, kit: paper })
  const kinds = (person: Person) => of(person).map(({ design }) => design.kind)
  assert.equal(kinds(SAMPLE_PEOPLE[1]!).filter(kind => kind === 'certificate').length, 1)
  assert.equal(kinds(SAMPLE_PEOPLE[2]!).filter(kind => kind === 'certificate').length, 0)
  const back = (person: Person) => of(person).find(({ design }) => design.part === 'back')!.page
  assert.deepEqual(back(SAMPLE_PEOPLE[1]!), back(SAMPLE_PEOPLE[2]!))
})

test('the short name stands on card and greeting, the whole name everywhere else, and no name on the back of a card', () => {
  const huda: Person = { ...SAMPLE_PEOPLE[1]!, short: { nameEn: 'Huda W.' }, smaller: true }
  const designs = designsOf({ ...START, certificate: { ...START.certificate, people: ['p2'] } }, SAMPLE_OFFICE, [huda], DAY)
  const names = Object.fromEntries(designs.map(design => [
    [design.kind, design.part].filter(Boolean).join(' '),
    detailsFor(huda, design, SAMPLE_OFFICE).nameEn,
  ]))
  assert.deepEqual(names, {
    signature: 'Huda Al-Warraq', 'card front': 'Huda W.', 'card back': undefined, 'greeting square': 'Huda W.',
    'greeting upright': 'Huda W.', certificate: 'Huda Al-Warraq',
  })
  assert.equal(detailsFor(huda, designs.find(({ part }) => part === 'back')!, SAMPLE_OFFICE).officeEn, 'Ghaima Shades')
  for (const { design, page } of pagesOf(huda, { designs, office: SAMPLE_OFFICE, kit: paper })) {
    assert.deepEqual(
      page,
      layout(forPerson(design, huda), detailsFor(huda, design, SAMPLE_OFFICE), paper),
      'a screen that lays out one page gets the same page')
  }
})

test('a folder on the web must be a safe address, or the pictures of a signature stay out', () => {
  for (const good of ['https://www.example.com/mail', 'https://example.com/a/b/']) assert.ok(isWebFolder(good), good)
  for (const bad of [
    '', 'http://example.com', 'www.example.com', 'javascript:alert(1)', 'https://', 'https://example.com/"x', 'file:///x',
  ]) {
    assert.ok(!isWebFolder(bad), bad)
  }
})

test('contacts for the phone book, and names for the big download', () => {
  const file = contactsFile({ people: SAMPLE_PEOPLE, office: SAMPLE_OFFICE, language: 'en' })
  assert.equal(file.match(/BEGIN:VCARD/g)!.length, SAMPLE_PEOPLE.length)
  assert.ok(file.includes(contactCard(detailsOf(SAMPLE_PEOPLE[1]!, SAMPLE_OFFICE), 'en')))
  assert.deepEqual(
    [packageName(SAMPLE_OFFICE, 'en', DAY), packageName(SAMPLE_OFFICE, 'ar', DAY), packageName({}, 'en', DAY), packageName({}, 'ar', '')],
    ['Ghaima Shades 2026-12-24', 'غيمة للمظلات 2026-12-24', 'Staff list 2026-12-24', 'قائمة الموظفين'])
  assert.deepEqual(
    [packageName({ officeEn: 'Ghaima Shades' }, 'ar', DAY), packageName({ officeAr: 'غيمة للمظلات' }, 'en', DAY)],
    ['Ghaima Shades 2026-12-24', 'غيمة للمظلات 2026-12-24'],
    'an office with a name in one language only')
  assert.deepEqual(making({ what: 'card', done: 18, all: 30 }), { ar: 'البطاقة 18 من 30', en: 'Staff card 18 of 30' })
})
