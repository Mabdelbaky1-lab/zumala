// What an office chooses: the finished designs, one change for everybody, own words, the next occasion and its dates.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calendarOf } from '../../src/lib/calendar.ts'
import { frameOf, panelFor, resized } from '../../src/lib/click.ts'
import { contrast, palette } from '../../src/lib/colour.ts'
import { fieldsIn, type Design, type Kind } from '../../src/lib/design.ts'
import { detailsFor } from '../../src/lib/handover.ts'
import { layout } from '../../src/lib/layout.ts'
import { LOOKS, lookOf } from '../../src/lib/looks.ts'
import { offeredUntil, occasionsFrom, today, written, type Occasion } from '../../src/lib/occasions.ts'
import { detailsOf, type Person } from '../../src/lib/person.ts'
import { SAMPLE_OFFICE, SAMPLE_PEOPLE } from '../files/thirty.ts'
import { inDays, nextOccasion, whiteOn } from '../../src/lib/say.ts'
import { cornersOf } from '../../src/lib/change.ts'
import {
  changeCorners, changeOf, changeParts, changeWords, designsOf, KINDS, missingFact, occasionOf, signerOf, START, ticked,
  type Settings,
} from '../../src/lib/settings.ts'
import { withoutMarks } from '../../src/lib/text.ts'
import { greetingWords, type Certificate } from '../../src/lib/words.ts'
import { paper, textsOf } from './kit.ts'

const DAY = '2026-12-24', office = { ...SAMPLE_OFFICE, logo: 'l' }, huda = SAMPLE_PEOPLE[1]!
const designs = (settings: Settings, people = SAMPLE_PEOPLE, from = DAY) => designsOf(settings, office, people, from)
const one = (settings: Settings, kind: Kind, part?: Design['part'], from = DAY) =>
  designs(settings, SAMPLE_PEOPLE, from).find(design => design.kind === kind && (!part || design.part === part))!
const wordsOn = (design: Design, person: Person = huda, of = office) => {
  const page = layout(design, detailsOf(person, of), paper)
  return Object.fromEntries(textsOf(page).map(({ id, lines }) => [id, lines.map(line => line.text).join(' ')]))
}

test('the first second: five finished pages for the sample, in both languages', () => {
  assert.deepEqual(designs(START).map(({ kind, id, part, version }) => [kind, id, part, version].join(' ')), [
    'signature weave  both', 'card weave front both', 'card weave back both', 'greeting cloth square both',
    'greeting cloth upright both', 'certificate weave  both',
  ])
  assert.deepEqual(KINDS.map(kind => LOOKS[kind].map(({ name }) => name.en).join()), [
    'Weave,Axis,Letter', 'Weave,Axis,Letter', 'Cloth,Drawing,Scene,Words', 'Weave,Axis',
  ])
  assert.deepEqual(LOOKS.greeting.map(({ name }) => name.ar), ['النسيج', 'الرسمة', 'المشهد', 'الكلمات'])
  for (const kind of KINDS) {
    for (const { id } of LOOKS[kind]) assert.equal(one({ ...START, [kind]: { ...START[kind], look: id } }, kind).id, id)
  }
  assert.deepEqual(fieldsIn(designs(START)).sort(), [
    'email', 'mobile', 'nameAr', 'nameEn', 'number', 'phone', 'photo', 'titleAr', 'titleEn',
  ])
})

test('a look that no longer exists becomes the first one, so an old file still opens', () => {
  assert.equal(one({ ...START, card: { look: 'gone' } }, 'card').id, 'weave')
})

test('one change holds for everybody, for both shapes of a greeting, and only for this look', () => {
  const [square, upright, other] = [
    one(START, 'greeting', 'square'),
    one(START, 'greeting', 'upright'),
    one({ ...START, greeting: { ...START.greeting, look: 'scene' } }, 'greeting'),
  ]
  const page = layout(square!, detailsOf(huda, office), paper)
  const panel = panelFor(square!, page, 'greetingAr')!
  const settings = changeParts(START, square!, 'greetingAr', resized(panel, {}, panel.size * 0.8))
  assert.deepEqual(
    [changeOf(settings, square!, 'greetingAr'), changeOf(settings, upright!, 'greetingAr'), changeOf(settings, other!, 'greetingAr')],
    [{ scale: 0.8 }, { scale: 0.8 }, undefined])
  const size = (made: Design, person: Person) =>
    textsOf(layout(made, detailsOf(person, office), paper)).find(({ id }) => id === 'greetingAr')!.size
  for (const person of SAMPLE_PEOPLE.filter(({ nameAr }) => nameAr)) {
    assert.ok(Math.abs(size(one(settings, 'greeting', 'square'), person) / size(square!, person) - 0.8) < 1e-9, person.nameEn)
  }
  assert.deepEqual(changeParts(settings, square!, 'greetingAr').changes['greeting.cloth'], {}, 'as designed again')
  assert.deepEqual(START.changes, {}, 'the start is never touched, so "Undo" only has to keep the old settings')
})

test('both sides of a card keep their own changes, and two parts can be changed at once', () => {
  const start: Settings = { ...START, card: { look: 'axis' } }
  const [front, back] = [one(start, 'card', 'front'), one(start, 'card', 'back')]
  const settings = changeParts(changeParts(start, front, ['nameAr', 'nameEn'], { hidden: true }), back, 'logo', { scale: 1.2 })
  assert.deepEqual(settings.changes, {
    'card.axis.front': { nameAr: { hidden: true }, nameEn: { hidden: true } },
    'card.axis.back': { logo: { scale: 1.2 } },
  })
  assert.equal(wordsOn(one(settings, 'card', 'front')).nameAr, undefined)
  const logoOn = (design: Design) => frameOf(layout(design, detailsOf({ id: '' }, office), paper), 'logo')!
  assert.ok(logoOn(one(settings, 'card', 'back')).w > logoOn(back).w)
})

test('the other format of a card has its own changes, and the names of 1.0 stay with the format of 1.0', () => {
  const front = (settings: Settings) => one(settings, 'card', 'front'), wide: Settings = { ...START, card: { look: 'weave', format: 'wide' } }
  assert.deepEqual([front(START), front({ ...START, card: { look: 'weave', format: 'upright' } }), front(wide)].map(({ w, h }) => w > h), [
    false, false, true,
  ])
  const settings = changeParts(changeParts(wide, front(START), 'nameEn', { dy: 1 }), front(wide), 'nameEn', { dy: 2 })
  assert.deepEqual(settings.changes, { 'card.weave.front': { nameEn: { dy: 1 } }, 'card.weave.wide.front': { nameEn: { dy: 2 } } })
  const y = (settings: Settings) => front(settings).layers.find(({ id }) => id === 'nameEn')!.box.y
  assert.ok(Math.abs(y(settings) - y(wide) - 2) < 1e-9, 'the change of the wide one is on the wide one')
  assert.ok(Math.abs(y({ ...settings, card: START.card }) - y(START) - 1) < 1e-9, 'and that of the upright one on the upright one')
  assert.deepEqual(front({ ...START, card: { look: 'axis', format: 'wide' } }), front({ ...START, card: { look: 'axis' } }), 'Axis lies down by itself')
  const keys = LOOKS.card.map(({ id }) => (['upright', 'wide'] as const).map(format =>
    Object.keys(changeParts(START, front({ ...START, card: { look: id, format } }), 'x', { dy: 1 }).changes).join()))
  assert.deepEqual(keys.slice(0, 3), [
    ['card.weave.front', 'card.weave.wide.front'], ['card.axis.upright.front', 'card.axis.front'], ['card.letter.front', 'card.letter.wide.front'],
  ])
})

test('a code comes to the back that is there already, so what was changed on it by hand stays', () => {
  for (const { id } of LOOKS.card) for (const format of [undefined, 'upright', 'wide'] as const) {
    const back = (settings: Settings, code?: 'web') => one({ ...settings, card: { look: id, ...(format && { format }), ...(code && { code }) } }, 'card', 'back')
    const settings = changeParts(START, back(START), 'officePhone', { hidden: true })
    assert.deepEqual(changeOf(settings, back(settings, 'web'), 'officePhone'), { hidden: true })
    const shown = (design: Design) => frameOf(layout(design, detailsFor({ id: '' }, design, office), paper), 'officePhone')
    assert.deepEqual([shown(back(START, 'web')) !== undefined, shown(back(settings, 'web'))], [true, undefined], `${id} ${format}`)
  }
})

test('letters, and what stands on the back of a card, reach the pages they are meant for, and no others', () => {
  const settings: Settings = {
    ...START, card: { look: 'weave', code: 'contact' }, greeting: { ...START.greeting, letters: 'kufi' },
    certificate: { ...START.certificate, letters: 'hand' },
  }
  const chosen = (settings: Settings) => designs(settings).map(({ kind, letters, code }) => [kind, letters, code].filter(Boolean).join(' '))
  assert.deepEqual(chosen(settings), [
    'signature', 'card contact', 'card contact', 'greeting kufi', 'greeting kufi', 'certificate hand',
  ])
  assert.deepEqual(chosen(START), ['signature', 'card', 'card', 'greeting', 'greeting', 'certificate'], 'missing means as in 1.0')
})

test('the size for a chat is made only when the office has chosen it', () => {
  const { pages } = lookOf('greeting', 'cloth'), parts = (shape: Settings['greeting']['shape']) =>
    designs({ ...START, greeting: { ...START.greeting, shape } }).filter(({ kind }) => kind === 'greeting').map(({ part }) => part)
  const isNew = !pages.some(({ part }) => part === 'chat')
  if (isNew) pages.splice(1, 0, { ...pages[0]!, part: 'chat', h: 1350 })
  try {
    assert.deepEqual([parts('square'), parts('upright'), parts('chat')], [['square', 'upright'], ['square', 'upright'], ['square', 'chat', 'upright']])
  } finally { if (isNew) pages.splice(1, 1) }
})

test('own words stay with their occasion, and an empty text brings the usual ones back', () => {
  const fitr: Settings = { ...START, greeting: { ...START.greeting, day: 'fitr' } }
  const mine = changeWords(fitr, 'greeting', { greetingAr: 'عيدكم  مبارك\u202E', greetingEn: 'A blessed Eid' }, DAY)
  assert.deepEqual([wordsOn(one(mine, 'greeting')).greetingAr, wordsOn(one(mine, 'greeting')).greetingEn], ['عيدكم مبارك', 'A blessed Eid'])
  assert.equal(
    wordsOn(one({ ...mine, greeting: { ...mine.greeting, day: 'national' } }, 'greeting')).greetingAr,
    greetingWords('national').greetingAr)
  const back = changeWords(mine, 'greeting', { greetingAr: ' ', greetingEn: '' }, DAY)
  assert.deepEqual([back.texts['greeting.fitr'], wordsOn(one(back, 'greeting')).greetingAr], [{}, greetingWords('fitr').greetingAr])
  const card = changeWords(START, 'card', { foundEn: 'Is this your card?' })
  assert.equal(wordsOn(one(card, 'card', 'back')).foundEn, 'Is this your card?')
})

test('a certificate: its facts, its date, who signs it, and who gets one', () => {
  const settings: Settings = {
    ...START,
    certificate: {
      ...START.certificate,
      kind: 'finished',
      facts: { ar: { course: 'السلامة', hours: 'ساعتين' }, en: { course: 'Safety', hours: '2 hours' } },
      date: '2026-12-23',
      signer: 'p1',
      people: ['p2', 'p5'],
    },
  }
  const design = one(settings, 'certificate'), words = wordsOn(design)
  assert.deepEqual(design.only, ['p2', 'p5'])
  assert.match(words.beforeEn!, /^The management of Ghaima Shades|^Ghaima Shades/)
  assert.match(words.afterEn!, /Safety/)
  assert.ok(
    words.afterEn!.includes(written('2026-12-23', 'en')) && words.afterAr!.includes(written('2026-12-23', 'ar')),
    JSON.stringify(words))
  assert.deepEqual(
    [words.signerAr, words.signerEn, words.signerTitleEn],
    [SAMPLE_PEOPLE[0]!.nameAr, SAMPLE_PEOPLE[0]!.nameEn, SAMPLE_PEOPLE[0]!.titleEn])
  const typed = changeWords(settings, 'certificate', { signerEn: 'Somebody Else' })
  assert.equal(wordsOn(one(typed, 'certificate')).signerEn, 'Somebody Else')
  const { officeAr: _, ...inEnglish } = office
  const [certificate] = designsOf(settings, inEnglish, SAMPLE_PEOPLE, DAY).filter(({ kind }) => kind === 'certificate')
  assert.match(wordsOn(certificate!, huda, inEnglish).beforeAr!, /Ghaima Shades/, 'no sentence without the name of the office')
})

test('the general manager signs, as long as nobody else is chosen', () => {
  const chosen = (signer?: string): Settings => ({ ...START, certificate: { ...START.certificate, signer } })
  assert.deepEqual(
    [undefined, 'p2', '', 'p99'].map(signer => wordsOn(one(chosen(signer), 'certificate')).signerEn),
    ['Waleed Al-Saffar', 'Huda Al-Warraq', undefined, undefined],
    'the general manager, somebody else, nobody, and somebody who is no longer in the list')
  const signs = (title: string) => signerOf([{ id: 'p1', titleEn: 'Accountant' }, { id: 'p2', titleEn: title }], START)?.id === 'p2'
    && signerOf([{ id: 'p1', titleAr: 'محاسب' }, { id: 'p2', titleAr: title }], START)?.id === 'p2'
  const bosses = ['General Manager', 'general  manager', 'GM', 'G.M.', 'المدير العام', 'مدير عام', 'المديرة العامة', 'المدير العــام']
  const others = [
    'Assistant General Manager', 'General Manager Office', 'Sales Manager', 'نائب المدير العام', 'مدير عام المبيعات', 'مدير',
    'سكرتيرة المدير العام', '',
  ]
  assert.deepEqual([...bosses, ...others].filter(signs), bosses)
})

test('somebody who was ticked and has left the list gets no certificate', () => {
  const settings: Settings = { ...START, certificate: { ...START.certificate, people: ['p5', 'p99', 'p2'] } }
  assert.deepEqual(ticked(SAMPLE_PEOPLE, settings).map(({ id }) => id), ['p2', 'p5'], 'in the order of the list')
  assert.deepEqual(one(settings, 'certificate').only, ['p2', 'p5'])
})

test('without the name of the course there is no certificate for it, and one language is enough', () => {
  const settings = (kind: Certificate, ar?: string, en?: string): Settings =>
    ({ ...START, certificate: { ...START.certificate, kind, facts: { ar: { course: ar }, en: { course: en } } } })
  assert.deepEqual(
    [
      settings('thanks'), settings('attended'), settings('finished', ' ', ''), settings('attended', 'السلامة'),
      settings('finished', '', 'Safety'),
    ]
      .map(missingFact),
    [undefined, 'course', 'course', undefined, undefined])
  const after = (made: Settings) =>
    Object.entries(wordsOn(one(made, 'certificate')))
      .flatMap(([id, text]) => (/^after/.test(id) ? [withoutMarks(text).replaceAll('\u00A0', ' ')] : []))
  assert.deepEqual(
    after(settings('finished', '', 'Excel')),
    ['دورة «Excel» بنجاح بتاريخ 24 ديسمبر 2026.', 'successfully completed the course “Excel” on 24 December 2026.'],
    'a course that has only an English name')
  assert.deepEqual(
    after(settings('attended', 'السلامة')),
    ['دورة «السلامة» بتاريخ 24 ديسمبر 2026.', 'attended the course “السلامة” on 24 December 2026.'])
  assert.deepEqual(
    after(settings('attended')),
    ['دورة «…» بتاريخ 24 ديسمبر 2026.', 'attended the course “…” on 24 December 2026.'],
    'a hole that everybody sees')
})

test('hours can be typed as a number, and each kind of certificate says them in its own way', () => {
  const after = (kind: Certificate, hours: string) => {
    const facts = { ar: { course: 'السلامة', hours }, en: { course: 'Safety', hours } }
    const words = wordsOn(one({ ...START, certificate: { ...START.certificate, kind, facts } }, 'certificate'))
    return [words.afterAr, words.afterEn].join(' ').replaceAll('\u00A0', ' ')
  }
  assert.match(after('attended', '2'), /ومدتها ساعتان\..*It lasted 2 hours\./)
  assert.match(after('finished', '٢'), /بعد ساعتين من التدريب\..*after 2 hours of training\./)
  assert.match(after('finished', 'ثلاثة أيام'), /بعد ثلاثة أيام من التدريب/)
  assert.match(after('attended', '1.5'), /ومدتها ساعة ونصف\..*It lasted 1\.5 hours\./)
  assert.match(after('attended', '3.'), /ومدتها 3 ساعات\..*It lasted 3 hours\./, 'while somebody is still typing')
  for (const nothing of ['', '0', '0.']) assert.doesNotMatch(after('attended', nothing), /ومدتها|lasted/, `“${nothing}”`)
})

test('a logo that shows the name already: the name is not written beside it, but stays on the back', () => {
  const settings: Settings = { ...START, nameInLogo: true }, shown = changeParts(START, one(START, 'greeting'), 'logo', { hidden: false })
  assert.equal(wordsOn(one(settings, 'signature')).officeEn, undefined)
  assert.equal(wordsOn(one(START, 'signature')).officeEn, 'Ghaima Shades')
  const bare = { ...SAMPLE_OFFICE, logo: '' }
  assert.equal(
    wordsOn(designsOf(settings, bare, SAMPLE_PEOPLE, DAY)[0]!, huda, bare).officeEn,
    'Ghaima Shades',
    'without a logo the name must be there')
  assert.ok(Object.values(wordsOn(one({ ...shown, nameInLogo: true }, 'card', 'back'))).join(' ').includes('12 Sample Street'))
})

test('the languages follow from the list, can be chosen for one piece, and each person can have an own one', () => {
  const arabic = SAMPLE_PEOPLE.map(({ nameEn, titleEn, ...person }) => person)
  assert.deepEqual([...new Set(designs(START, arabic).map(({ version }) => version))], ['ar'])
  assert.deepEqual(
    designs({ ...START, card: { ...START.card, version: 'en' } })
      .map(({ kind, version }) => `${kind} ${version}`)
      .filter(text => text.startsWith('card')),
    ['card en', 'card en'])
  const ids = (person: Person) => Object.keys(wordsOn(one(START, 'signature'), person)).filter(id => id.startsWith('name')).sort()
  assert.deepEqual(
    [ids(huda), ids({ ...huda, version: 'ar' }), ids(SAMPLE_PEOPLE[8]!)],
    [['nameAr', 'nameEn'], ['nameAr'], ['nameEn']],
    'the ninth has no Arabic name')
})

// ---- the days

test('the next occasion follows from the day, and the office can choose another one or set its date', () => {
  const next = occasionOf(START, DAY)
  assert.deepEqual(next, { day: 'ramadan', date: '2027-02-08', inDays: 46, expected: true })
  assert.deepEqual(nextOccasion(next), { ar: 'المناسبة القادمة: رمضان، بعد 46 يومًا', en: 'Next: Ramadan, in 46 days' })
  assert.deepEqual([0, 1, 2, 7, 60].map(n => inDays(n)), [
    { ar: 'اليوم', en: 'today' },
    { ar: 'غدًا', en: 'tomorrow' },
    { ar: 'بعد يومين', en: 'in 2 days' },
    { ar: 'بعد 7 أيام', en: 'in 7 days' },
    { ar: 'بعد 60 يومًا', en: 'in 60 days' },
  ])
  const chosen = occasionOf({ ...START, greeting: { ...START.greeting, day: 'national' } }, DAY)
  assert.deepEqual([chosen.day, chosen.date, chosen.expected], ['national', '2027-09-23', false])
  const seen = occasionOf({ ...START, greeting: { ...START.greeting, dates: { ramadan: '2027-02-09' } } }, DAY)
  assert.deepEqual([seen.date, seen.expected, seen.inDays], ['2027-02-09', false, 47])
  assert.equal(
    occasionOf({ ...START, greeting: { ...START.greeting, dates: { ramadan: '2026-02-18' } } }, DAY).date,
    '2027-02-08',
    'a date of last year says nothing about this one')
  assert.equal(one(START, 'greeting', 'square', '2027-09-20').day, 'national')
})

test('in the middle of Ramadan the next occasion is proposed, and no day is ever "in -14 days"', () => {
  const proposed = (day: string) => occasionOf(START, day).day
  assert.deepEqual(
    [
      '2027-02-08', '2027-02-15', '2027-02-16', '2027-02-22', '2027-02-25', '2027-02-26', '2027-03-08', '2027-03-12',
      '2027-03-13',
    ].map(proposed),
    ['ramadan', 'ramadan', 'founding', 'founding', 'founding', 'fitr', 'fitr', 'fitr', 'adha'])
  assert.equal(
    occasionOf({ ...START, greeting: { ...START.greeting, day: 'ramadan' } }, '2027-02-20').inDays,
    -12,
    'whoever still wants Ramadan gets this one and not next year\'s')
  assert.deepEqual([-1, -14].map(inDays), [{ ar: 'هذه الأيام', en: 'now' }, { ar: 'هذه الأيام', en: 'now' }])
})

test('the five days in their order, their dates in both calendars, and how long a greeting is offered', () => {
  const coming = occasionsFrom('2026-12-23')
  assert.deepEqual(coming.map(({ day, date }) => [day, date]), [
    ['ramadan', '2027-02-08'], ['founding', '2027-02-22'], ['fitr', '2027-03-09'], ['adha', '2027-05-16'],
    ['national', '2027-09-23'],
  ])
  const dates = ([undefined, 'short', 'both'] as const).flatMap(how =>
    (['ar', 'en'] as const).map(lang => written('2026-12-23', lang, how)))
  assert.deepEqual(dates.map(date => date.replaceAll('\u00A0', ' ')), [
    '23 ديسمبر 2026', '23 December 2026', '23 ديسمبر', '23 December', '14 رجب 1448هـ الموافق 23 ديسمبر 2026م', '23 December 2026',
  ])
  assert.deepEqual(dates.map(date => date.split(' ').length), [1, 1, 1, 1, 3, 1], 'a date never breaks in the middle')
  assert.deepEqual(coming.map(offeredUntil), ['2027-03-09', '2027-03-04', '2027-03-19', '2027-05-26', '2027-10-03'])
  assert.deepEqual(
    occasionsFrom('2027-03-01')[0],
    { day: 'ramadan', date: '2027-02-08', inDays: -21, expected: true },
    'in the middle of Ramadan it is still Ramadan')
  assert.equal(occasionsFrom('2027-03-11')[0]!.day, 'fitr')
  assert.equal(today(new Date(2026, 11, 24, 0, 30)), '2026-12-24', 'half an hour after midnight in Riyadh it is still yesterday in London')
})

test('the days for a calendar: whole days, a reminder a week before, and lines that every program takes', () => {
  const file = calendarOf(occasionsFrom(DAY), 'ar'), lines = file.split('\r\n')
  assert.equal(file.match(/BEGIN:VEVENT/g)!.length, 5)
  assert.equal(file.match(/TRIGGER:-P7D/g)!.length, 5)
  assert.ok(file.includes('DTSTART;VALUE=DATE:20270923\r\nDTEND;VALUE=DATE:20270924'))
  assert.ok(lines.every(line => new TextEncoder().encode(line).length <= 75))
  assert.equal(lines.at(-1), '')
  const expected = (day: Occasion) =>
    new RegExp(`UID:${day}-[^]*?END:VEVENT`).exec(file.replaceAll('\r\n ', ''))![0].includes('DESCRIPTION:موعد متوقع')
  assert.deepEqual((['ramadan', 'fitr', 'adha', 'national', 'founding'] as const).map(expected), [true, true, true, false, false])
  assert.doesNotMatch(file, /غيمة|Ghaima|example/)
})

test('the sentence below the colour says what white letters on it look like', () => {
  assert.match(whiteOn(contrast('#ffffff', '#1c50a8')).en, /^White letters on it are easy to read \(\d+\.\d to 1\)\.$/)
  assert.match(whiteOn(contrast('#ffffff', '#ffc42e')).ar, /داكنة/)
  assert.ok(contrast(palette('#ffc42e').onBrand, '#ffc42e') >= 4.5, 'and that is what happens')
})

test('"Corners: Square, Rounded, Circle": the shape that a look has by itself is no change, and other changes of the photo stay', () => {
  const card = one(START, 'card', 'front'), greeting = one(START, 'greeting')
  assert.deepEqual([cornersOf(card), cornersOf(greeting), cornersOf(one(START, 'card', 'back'))], ['square', 'round', undefined])
  const wider = changeParts(START, card, 'photo', { scale: 0.9 })
  const after = (['round', 'circle', 'square'] as const).map(shape => changeCorners(wider, card, shape))
  assert.deepEqual(after.map(settings => changeOf(settings, card, 'photo')), [
    { scale: 0.9, corners: 0.25 },
    { scale: 0.9, corners: 1 },
    { scale: 0.9 },
  ])
  assert.deepEqual(after.map(settings => cornersOf(one(settings, 'card', 'front'))), ['round', 'circle', 'square'])
  assert.deepEqual(
    changeOf(changeCorners(after[0]!, one(after[0]!, 'card', 'front'), 'square'), card, 'photo'),
    { scale: 0.9 },
    'back again, also from a changed card')
  assert.deepEqual(
    (['round', 'circle', 'square'] as const).map(shape => changeOf(changeCorners(START, greeting, shape), greeting, 'photo')),
    [undefined, { corners: 1 }, { corners: 0 }])
})
