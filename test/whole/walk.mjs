// The whole way through the page, as somebody in an office goes it: the two people that it opens with, an office of thirty with the six
// mistakes that every list has, a list of one's own, the company, the
// download, the page for the colleagues, and the next occasion with somebody new. Nothing here knows which browser it is in: path.mjs
// goes this way in Chrome with a real mouse and real files, browsers.mjs in every browser that has a driver.
//
// hand: what a person does. { run(code), until(code), click(css), type(text), key(name), give(css, name, data) for a file that is opened,
// take(act) for the file that act saves, see(name, data) for a page that was saved, again() for a new visitor, look(name) for a picture }
import assert from 'node:assert/strict'
import { TEXTS } from '../../src/app/texts.ts'
import { FILE_NAMES } from '../../src/lib/index.ts'
import { EVERYONE as SAY } from '../../src/lib/say.ts'
import { openZip } from '../../src/lib/zip.ts'
import { thirtyFile } from '../files/thirty-file.mjs'

const HEAD = ['Name', 'Name in Arabic', 'Job title', 'المسمى الوظيفي', 'Mobile', 'E-mail', 'Staff number']
/** An office of thirteen: from there on the page for the colleagues has a field to look for a name. The phone numbers are written in four ways, as in every real list. */
export const PEOPLE = [
  ['Huda Al-Warraq', 'هدى الوراق', 'Office manager', 'مديرة المكتب', '0522000901', 'huda@example.com', '0201'],
  ['Majed Al-Khayyat', 'ماجد الخياط', 'Accountant', 'محاسب', '٠٥٢٢٠٠٠٩٠٢', 'majed@example.com', '0202'],
  ['Lina Al-Sayegh', 'لينا الصايغ', 'Designer', 'مصممة', '+966 52 200 0903', 'lina@example.com', '0203'],
  ['Salman Al-Qattan', 'سلمان القطان', 'Site engineer', 'مهندس موقع', '00966522000904', 'salman@example.com', '0204'],
  ['Dana Al-Sabbagh', 'دانة الصباغ', 'Sales', 'مبيعات', '052 200 0905', 'dana@example.com', '0205'],
  ['Badr Al-Tahhan', 'بدر الطحان', 'Driver', 'سائق', '0522000906', 'badr@example.com', '0206'],
  ['Yousef Al-Haddad', 'يوسف الحداد', 'Technician', 'فني', '0522000907', 'yousef@example.com', '0207'],
  ['Reem Al-Sarhan', 'ريم السرحان', 'Purchasing', 'مشتريات', '0522000908', 'reem@example.com', '0208'],
  ['Fahad Al-Najjar', 'فهد النجار', 'Carpenter', 'نجار', '0522000910', 'fahad@example.com', '0209'],
  ['Maha Al-Nahhas', 'مها النحاس', 'Accountant', 'محاسبة', '0522000911', 'maha@example.com', '0210'],
  ['Waleed Al-Dabbagh', 'وليد الدباغ', 'Storekeeper', 'أمين مستودع', '0522000912', 'waleed@example.com', '0211'],
  ['Sara Al-Attar', 'سارة العطار', 'Reception', 'موظفة استقبال', '0522000913', 'sara@example.com', '0212'],
  ['Hamad Al-Saffar', 'حمد الصفار', 'Welder', 'لحّام', '0522000914', 'hamad@example.com', '0213'],
]
const ALL = PEOPLE.length
export const LIST = [HEAD, ...PEOPLE].map(cells => cells.join('\t')).join('\n')
const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 40"><rect width="80" height="40" rx="8" fill="#7a2e4d"/>
<circle cx="24" cy="20" r="11" fill="#e8b04a"/></svg>`
export const COMPANY = { officeEn: 'Noor Workshop', officeAr: 'ورشة نور' }

const quoted = JSON.stringify, at = key => `[data-key="${key}"]`, one = css => `document.querySelector(${quoted(css)})`
const textOf = css => `(${one(css)}?.innerText ?? '').replace(/\\s+/g, ' ').trim()`
/** The first control of a page with these words, for a page whose buttons have no keys. */
const called = words => `[...document.querySelectorAll('button')].find(e => e.getClientRects().length && e.innerText.trim() === ${quoted(words)})`

/** Everything that a hand does in more than one step. What the hand brings itself comes first: the keyboard alone presses in its own way. */
export function handy(hand) {
  const { run, until, click, type, key } = hand
  const focus = css => run(`(e => { e.focus(); return document.activeElement === e })(${one(css)})`)
  return {
    says: (css, words) => until(`${textOf(css)} === ${quoted(words.replace(/\s+/g, ' ').trim())}`),
    text: css => run(textOf(css)),
    /** With the keyboard: a control gets the focus and Enter. */
    async enter(css) { assert.ok(await focus(css), `${css} takes no focus`); await key('Enter') },
    /** Writes over whatever stands in a field. */
    async write(css, words) {
      await focus(css)
      await run(`${one(css)}.select()`)
      await key('Backspace')
      await type(words)
    },
    /** Presses a button by its words. */
    async press(words) {
      await run(`(e => { e.dataset.pressed = ''; return 1 })(${called(words)})`)
      await click('[data-pressed]')
      await run(`document.querySelectorAll('[data-pressed]').forEach(e => { delete e.dataset.pressed }), 1`)
    },
    /** Puts text on the page as if it was pasted. The clipboard of this computer is left alone. */
    paste: words => run(`(data => {
      data.setData('text/plain', ${quoted(words)})
      const event = Object.defineProperty(new Event('paste', { bubbles: true, cancelable: true }), 'clipboardData', { value: data })
      return document.activeElement.dispatchEvent(event)
    })(new DataTransfer())`),
    /** Remembers whatever is copied from now on. */
    listen: () => run(`(copied = window.copied = [], addEventListener('copy', ({ clipboardData }) => {
      copied.push({ html: clipboardData.getData('text/html'), text: clipboardData.getData('text/plain') })
    }), 1)`),
    copied: () => run('copied.at(-1)'),
    ...hand,
  }
}

// ---- What comes out

const pointsToMm = n => Number((Number(n) * 25.4 / 72).toFixed(1))
/** Width and height of every page in mm: with its edge for cutting, and as it is in the end. */
function pagesOf(pdf) {
  const text = Buffer.from(pdf).toString('latin1'), boxes = name => [...text.matchAll(new RegExp(`/${name}\\s*\\[([^\\]]+)\\]`, 'g'))]
    .map(([, box]) => { const [x, y, right, top] = box.trim().split(/\s+/); return `${pointsToMm(right - x)} x ${pointsToMm(top - y)}` })
  const kinds = list => [...new Set(list)].join(' and ')
  return { pages: text.match(/\/Type\s*\/Page\b(?!s)/g).length, paper: kinds(boxes('MediaBox')), cut: kinds(boxes('TrimBox')) }
}
/** The list, the company and the settings, as they lie in the file for next time. */
async function insideOf(project) {
  const zip = openZip(project)
  return JSON.parse(new TextDecoder().decode(await zip.read('project.json')))
}

// ---- The way

const rows = n => `document.querySelectorAll('.f-row').length === ${n}`

/** What everybody finds at first: two invented people and one mistake. It is put right, and one press takes both of them away. */
async function meetTheTwo(hand, lang) {
  const t = TEXTS[lang], { says, enter, type, key, until } = hand, press = hand.tap ?? enter
  await until(rows(2))
  await says('.f-fix', t.toFix(1))
  await press(at('to-fix'))
  await until(one('#f-fix-0'))
  await key('End')
  await type('2') // a digit was missing
  await says('#f-fix-0-count', t.box.count(9, 9))
  await key('Enter')
  await says('.f-good', t.allGood)
  await says('.f-note p', lang === 'en' ? t.samples.who(2, 'Huda Al-Warraq', 'Ziad Al-Farran') : t.samples.who(2, 'هدى الوراق', 'زياد الفران'))
  await hand.look('two')
  await press(at('samples-gone'))
  await until(rows(0))
  await says('.f-note h2', t.empty.h)
}
async function bringTheThirty(hand) {
  await hand.click(at('open'))
  await hand.give('.f-file', 'Ghaima Shades.zumala', await thirtyFile())
  await hand.until(rows(30))
}

/** The six mistakes that every list has, with the keyboard alone. */
export async function fixTheSix(hand, lang) {
  const t = TEXTS[lang], { says, enter, type, key, write, until } = hand
  await says('.f-fix', t.toFix(6))
  await enter(at('to-fix'))
  await until(`${one(at('fix-keep'))}`)
  await enter(at('fix-keep')) // Rowena has no photo: her card does without one
  await says('.f-fix', t.toFix(5))
  await write('#f-fix-0', 'شفيق موندال')
  await write('#f-fix-1', 'قصّاص أقمشة')
  await key('Enter')
  await says('.f-fix', t.toFix(4))
  await key('End')
  await type('6') // one digit was missing
  await says('#f-fix-0-count', t.box.count(9, 9))
  await key('Enter')
  await says('.f-fix', t.toFix(3))
  await write('#f-fix-1', '0119') // two people had one number
  await key('Enter')
  await says('.f-fix', t.toFix(2))
  await enter(at('fix-keep'))
  await says('.f-fix', t.toFix(1))
  await key('Enter') // the short name that the page suggests
  await says('.f-good', t.allGood)
}

/** From a list on the clipboard to the page of one colleague and to the greeting of the next occasion. Gives what lies in the last file. */
export async function walk(plain, lang) {
  const hand = handy(plain), t = TEXTS[lang], names = FILE_NAMES[lang], { says, click, until, write, run } = hand
  await meetTheTwo(hand, lang)
  await bringTheThirty(hand)
  await fixTheSix(hand, lang)
  await hand.look('six-fixed')

  // A list of one's own
  await click(at('paste'))
  await hand.paste(LIST)
  await until(one('.f-table'))
  assert.match(await hand.text('.f-intro p'), lang === 'en' ? /^13 people and 7 columns/ : /^13 موظفًا و7 أعمدة/)
  await hand.look('columns')
  await click(at('column-use'))

  // The company, its logo and its colour
  await write(at('officeEn'), COMPANY.officeEn)
  await write(at('officeAr'), COMPANY.officeAr)
  await hand.give(at('logo'), 'logo.svg', Buffer.from(LOGO))
  await until(`${textOf('.d-slip')}.includes(${quoted(t.slips.look.fromLogo)})`)
  await says('.f-good', t.allGood)
  await hand.look('company')

  // The signature, copied
  await click(at('tab-signature'))
  await hand.listen()
  await click(at('copy'))
  await until(`copied.length === 1`)
  const signature = await hand.copied()
  assert.match(signature.html, /<table[^]*هدى الوراق[^]*Huda Al-Warraq|<table[^]*Huda Al-Warraq[^]*هدى الوراق/)
  assert.match(signature.text, /Noor Workshop/)
  await until(`${textOf('.toast')}.startsWith(${quoted(t.copied)})`) // Safari on the iPhone copies and says that it has not

  // The greeting, and three people who get a certificate
  await click(at('tab-greeting'))
  await click(at('d-greeting-scene'))
  await until(`${one(at('d-greeting-scene'))}.checked`)
  const other = await run(`${one(at('day-founding'))}.checked`) ? 'day-fitr' : 'day-founding' // the page begins with the next occasion
  await hand.look('greeting')
  await click(at('tab-certificate'))
  for (const id of ['p1', 'p3', 'p5']) await click(`${at(`row-${id}`)} .f-tick`)
  await says('.f-ticks h2', t.slips.certificate.brief(3))
  await hand.look('certificate')

  // The download
  await click(at('download'))
  await until(one(at('go')))
  if (!await run(`${one(at('give-folders'))}.checked`)) await click(at('give-folders'))
  await hand.look('hand-out')
  const packed = await hand.take(() => click(at('go'))), zip = openZip(new Uint8Array(packed.data)), office = COMPANY[lang === 'en' ? 'officeEn' : 'officeAr']
  await says('.d-sheet h2', t.sheets.ready.h)
  await hand.look('ready')
  assert.match(packed.name, new RegExp(`^${office} \\d{4}-\\d\\d-\\d\\d\\.zip$`))
  const inside = await contentsOf(zip, names, office)
  assert.deepEqual(inside.cards, { pages: 2 * ALL, paper: '60 x 91.6', cut: '54 x 85.6' }, 'front and back of every card, with 3 mm to cut away')
  assert.deepEqual(inside.certificates, { pages: 3, paper: '297 x 210', cut: '297 x 210' })
  assert.equal(inside.greetings.length, ALL)
  assert.ok(inside.folders.length >= ALL * 7 + 3, `only ${inside.folders.length} files in the folders`)
  assert.equal(inside.project.people.length, ALL)

  // The page for the colleagues, as one of them opens it
  await visitStaffPage(handy(await hand.see(inside.page)), lang)

  // Weeks later, on another computer: the file for next time, somebody new, the next occasion
  const later = handy(await hand.again()), added = 'Amal Al-Zajjaj'
  await later.click(at('open'))
  await later.give('.f-file', `${office}.zumala`, inside.projectFile)
  await later.until(`document.querySelectorAll('.f-row').length === ${ALL}`)
  await later.click(at('add'))
  await later.write(at('form-nameEn'), added)
  await later.write(at('form-nameAr'), 'أمل الزجاج')
  await later.write(at('form-email'), 'amal@example.com')
  await later.click(at('form-save'))
  await later.until(`document.querySelectorAll('.f-row').length === ${ALL + 1}`)
  await later.click(at('tab-greeting'))
  await later.click(at(other))
  await later.until(`${one(at(other))}.checked`)
  await later.click(at('download'))
  await later.until(one(at('go')))
  assert.ok((await later.text('.d-sheet')).includes(t.sheets.handout.onlyNew))
  await later.look('second-hand-out')
  const second = await later.take(() => later.click(at('go'))), next = await contentsOf(openZip(new Uint8Array(second.data)), names, office)
  assert.equal(next.greetings.length, ALL + 1, 'another occasion is new for everybody')
  assert.deepEqual(next.cards, { pages: 2, paper: '60 x 91.6', cut: '54 x 85.6' }, 'one card, front and back')
  assert.equal(next.project.people.at(-1).nameEn, added)
  const { people, office: company, settings, given } = next.project
  // Somebody new and the logo have names that come from the clock, and what went out remembers them too
  return {
    people: people.map(({ id, ...person }) => person), company: { ...company, logo: Boolean(company.logo) }, settings, given: Object.keys(given),
  }
}

async function contentsOf(zip, names, office) {
  const find = (folder, file) => zip.names.find(name => name.includes(` ${folder}/`) && name.endsWith(`/${file}`)), read = name => name && zip.read(name)
  const cards = await read(find(names.forPrinter, `${names.cards}.pdf`)), certificates = await read(find(names.toHandOver, `${names.certificates}.pdf`))
  const page = find(names.forColleagues, `${names.page}.html`), projectFile = await read(find(names.forNextTime, `${office}.zumala`))
  assert.ok(page && projectFile, `The download holds ${zip.names.join(', ')}`)
  const inFolder = folder => zip.names.filter(name => name.includes(` ${folder}/`) && !name.endsWith('/'))
  return {
    page: { name: page.split('/').at(-1), data: Buffer.from(await read(page)) },
    cards: cards && pagesOf(cards), certificates: certificates && pagesOf(certificates),
    greetings: inFolder(names.forChat), folders: inFolder(names.forOne),
    project: await insideOf(projectFile), projectFile: Buffer.from(projectFile),
  }
}

/** Huda looks for her name, types her own number, copies her signature and saves her greeting. */
async function visitStaffPage(hand, lang) {
  const { until, run, click, write, press } = hand
  const found = n => until(`document.querySelectorAll('.names li button').length === ${n}`)
  await found(ALL)
  if (await run('document.documentElement.lang') !== lang) await click('header button')
  await hand.look('staff')
  await write('#search', 'هدي') // not quite as the office has written it
  await found(1)
  await click('.names li button')
  await until(`document.querySelector('.signature')?.shadowRoot.querySelector('table') && ${one('.greeting img')}?.naturalWidth === 1080`)
  await write('#mobile', '0522000911')
  await hand.listen()
  await press(SAY.copy[lang])
  await until('copied.length === 1')
  assert.match((await hand.copied()).text.replace(/\D/g, ''), /522000911/, 'her own number stands in the signature')
  await until(called(SAY.copied[lang]))
  await hand.look('staff-copied')
  const { name, data } = await hand.take(() => press(SAY.save[lang]))
  assert.equal(name, `${lang === 'en' ? 'Huda Al-Warraq' : 'هدى الوراق'}.png`)
  assert.deepEqual([data.readUInt32BE(16), data.readUInt32BE(20)], [1080, 1080], 'the picture has the size of a square greeting')
}

/** With a finger on a phone: look, send the two away, bring the thirty, fix two mistakes, download. */
export async function walkOnPhone(plain, lang) {
  const hand = handy(plain), t = TEXTS[lang], { click, says, until, type } = hand
  await click(at('place-results'))
  await until(`document.querySelectorAll('.desk canvas').length >= 3`)
  await hand.look('phone-results')
  await click(at('place-list'))
  await meetTheTwo({ ...hand, tap: click }, lang)
  await bringTheThirty(hand)
  await click(at('to-fix'))
  await until(one(at('fix-keep')))
  await click(at('fix-keep'))
  await says('.f-fix', t.toFix(5))
  await hand.write('#f-fix-0', 'شفيق موندال')
  await hand.write('#f-fix-1', 'قصّاص أقمشة')
  await hand.look('phone-fix')
  await click(at('fix-save'))
  await says('.f-fix', t.toFix(4))
  await click(at('place-download'))
  await until(one(at('go')))
  await hand.look('phone-hand-out')
  const { name, data } = await hand.take(() => click(at('go')))
  assert.match(name, /\.zip$/)
  assert.ok(openZip(new Uint8Array(data)).names.length > 30)
  await says('.d-sheet h2', t.sheets.ready.h)
  await hand.look('phone-ready')
}
