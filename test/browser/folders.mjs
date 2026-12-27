// Opens what the office gives away: the folder of each colleague, the greetings for a chat, the pictures for the web, the
// phone book, and the one ZIP with everything. Every file has to be there, in the right size, and under a name that Windows and
// macOS accept. Then the other way: what the page sees in the logos that offices bring along (test/files/logos).
//   node test/browser/folders.mjs
//   node test/browser/folders.mjs webkit      in the engine of Safari, on a Mac
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { openZip } from '../../src/lib/zip.ts'
import { chrome } from '../../tools/chrome.mjs'
import { readPng } from '../../tools/pixels.mjs'
import { webkit } from '../../tools/webkit.mjs'
import { askedNobody, openProof } from './open.mjs'

const STRANGER = {
  nameAr: '../../<script>hacked=1</script>',
  nameEn: 'CON',
  titleEn: '"><img src=x onerror=hacked=1>',
  email: 'a@b.example\r\nEND:VCARD',
  number: '=1+1',
}
const ALWAYS = [
  'التهنئة - طولية.png', 'التهنئة - للمحادثة.png', 'التهنئة - مربعة.png', 'التوقيع.htm', 'التوقيع.txt', 'الشهادة.png', 'بطاقة الموظف - الظهر.png',
  'بطاقة الموظف - الوجه.png', 'جهة الاتصال.vcf',
]
// Width, height and dots per metre: 53.98 x 85.60 mm at 600 dots per inch, and A4 at 300. Without the 3 mm that a print shop cuts away.
const CARD = [1275, 2022, 23622]
const SIZES = {
  'التهنئة - مربعة': [1080, 1080],
  'التهنئة - للمحادثة': [1080, 1350],
  'التهنئة - طولية': [1080, 1920],
  'بطاقة الموظف - الوجه': CARD,
  'بطاقة الموظف - الظهر': CARD,
  'الشهادة': [3508, 2480, 11811],
}
const TAGS = ['!doctype', 'html', 'head', 'meta', 'title', 'body', 'table', 'tr', 'td', 'img', 'a', 'span', 'br']
const bytesOf = file => new Uint8Array(Buffer.from(file, 'base64')), sizeOf = png => [png.w, png.h, png.perMetre]

/** What the page has to see in the logos of test/files: what lies behind the sign, its colours, and its size without the margin. */
const TEAL = '#0f5c5a', SUN = '#e08a2c', LOGOS = {
  'two-colours.svg': { ground: 'clear', colours: [TEAL, SUN], size: [1000, 665] },
  'from-illustrator.svg': { ground: 'clear', colours: [TEAL, SUN], size: [1000, 665] },
  'with-name.svg': { ground: 'clear', colours: [TEAL, SUN], size: [982, 251] },
  'white-box.jpg': { ground: 'box', colours: [TEAL, SUN], size: [400, 266] },
  'white.png': { ground: 'clear', pale: true, colours: [], size: [600, 399] },
  'on-a-square.png': { ground: 'tile', colours: [TEAL], size: [600, 600] },
  'photo-of-a-sign.jpg': { ground: 'busy', colours: [], size: [900, 600] },
}
const TYPES = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg' }
const apart = (one, other) =>
  Math.max(...[1, 3, 5].map(at => Math.abs(parseInt(one.slice(at, at + 2), 16) - parseInt(other.slice(at, at + 2), 16))))

const NAMES = {
  ar: {
    page: '1 لزملائك/صفحة الموظفين.html',
    print: '2 للمطبعة',
    cards: 'بطاقات الموظفين.pdf',
    poster: 'لوحة الفريق.pdf',
    chat: '3 لواتساب',
    day: 'رمضان',
    one: '4 لكل موظف',
    handOver: '5 للتسليم/الشهادات.pdf',
    piece: [
      'التوقيع.htm', 'التوقيع.txt', 'بطاقة الموظف - الوجه.png', 'بطاقة الموظف - الظهر.png', 'التهنئة - مربعة.png',
      'التهنئة - طولية.png',
    ],
    certificate: 'الشهادة.png',
    contact: 'جهة الاتصال.vcf',
    next: '6 للمرة القادمة',
    kept: ['غيمة للمظلات.zumala', 'جهات الاتصال.vcf', 'قائمة الموظفين.xlsx'],
  },
  en: {
    page: '1 For your colleagues/Staff page.html',
    print: '2 For the print shop',
    cards: 'Staff cards.pdf',
    poster: 'Team poster.pdf',
    chat: '3 For WhatsApp',
    day: 'Ramadan',
    one: '4 For each person',
    handOver: '5 To hand over/Certificates.pdf',
    piece: [
      'Signature.htm', 'Signature.txt', 'Staff card - front.png', 'Staff card - back.png', 'Greeting - square.png',
      'Greeting - chat.png', 'Greeting - upright.png',
    ],
    certificate: 'Certificate.png',
    contact: 'Contact.vcf',
    next: '6 For next time',
    kept: ['Ghaima Shades.zumala', 'Contacts.vcf', 'Staff list.xlsx'],
  },
}
/**
 * Every file of the ZIP with every entry, in its order: numbered as an office works through them. ticked: so many of these
 * people get a certificate.
 */
function everyFile(language, people, ticked) {
  const { page, print, cards, poster, chat, day, one, piece, certificate, contact, handOver, next, kept } = NAMES[language]
  return [
    page,
    `${print}/${cards}`,
    `${print}/${poster}`,
    ...people.map(name => `${chat}/${name}, ${day}.png`),
    ...people.flatMap((name, i) => [...piece, ...(i < ticked ? [certificate] : []), contact].map(file => `${one}/${name}/${file}`)),
    handOver,
    ...kept.map(file => `${next}/${file}`),
  ]
}

const safari = process.argv[2] === 'webkit', browser = await (safari ? webkit() : chrome())
try {
  const { page: office } = await openProof(browser)

  for (const web of [true, false]) {
    const files = await office.run(`proof.folders(${web}, ${JSON.stringify(STRANGER)})`)
    const [folders, cards, greetings, pictures, contacts] = files.map(bytesOf)
    const zip = openZip(folders)
    const people = Map.groupBy(zip.names, name => name.split('/')[0])
    const read = async name => Buffer.from(await zip.read(name))
    assert.deepEqual([...people.keys()], [
      '0102 Huda Al-Warraq هدى الوراق',
      '0999 Huda Al-Warraq هدى الوراق',
      '0109 Shafiq Mondal',
      '000123456789 Abdulrahman bin Abdulaziz Al-Mithal Mubarak-Harrington عبد الرحمن بن عبد العزيز بن محمد المثال مبارك',
      '=1+1 CON .. .. script hacked=1 script',
    ], 'by number and by name, in both languages')

    for (const [folder, files] of people) {
      const inside = files.map(name => name.slice(folder.length + 1)), html = (await read(`${folder}/التوقيع.htm`)).toString()
      const sources = [...html.matchAll(/<img src="([^"]+)"/g)].map(([, source]) => source)
      const own = inside.filter(name => !ALWAYS.includes(name))
      assert.deepEqual(inside.filter(name => ALWAYS.includes(name)).sort(), ALWAYS)
      assert.ok(sources.length >= 1, 'at least the logo')
      if (web) assert.ok(!own.length && sources.every(source => source.startsWith('https://www.example.com/mail/')))
      else assert.deepEqual(sources.toSorted(), own.toSorted(), 'the pictures of the signature lie beside it, and nothing else does')
      for (const [name, [w, h, perMetre]] of Object.entries(SIZES)) {
        assert.deepEqual(sizeOf(readPng(await read(`${folder}/${name}.png`))), [w, h, perMetre], name)
      }
      const tags = new Set([...html.matchAll(/<\/?([^\s>]*)/g)].map(([, tag]) => tag.toLowerCase()))
      assert.ok([...tags].every(tag => TAGS.includes(tag)) && !/<[^>]* on\w+=/i.test(html), `typed text is never code: ${[...tags]}`)
      assert.match(
        (await read(`${folder}/جهة الاتصال.vcf`)).toString(),
        /^BEGIN:VCARD\r\nVERSION:3\.0\r\nN:.*\r\nFN:.+\r\n[^]*END:VCARD\r\n$/)
    }
    assert.match((await read('0102 Huda Al-Warraq هدى الوراق/التوقيع.txt')).toString(), /^\uFEFF[^]*هدى الوراق[^]*\+966 00 123 4518/)

    const fronts = openZip(cards)
    assert.deepEqual(
      fronts.names,
      [...[...people.keys()].map(folder => `${folder}.png`), 'بطاقة الموظف - الظهر.png'],
      'every front under the name of the person, and the back once')
    for (const name of fronts.names) assert.deepEqual(sizeOf(readPng(Buffer.from(await fronts.read(name)))), CARD, name)

    assert.deepEqual(openZip(greetings).names.slice(0, 7), [
      ...['0102', '0999'].flatMap(number =>
        ['مربعة', 'للمحادثة', 'طولية'].map(shape => `${number} Huda Al-Warraq هدى الوراق, رمضان - ${shape}.png`)),
      '0109 Shafiq Mondal, رمضان - مربعة.png',
    ])
    const names = openZip(pictures).names // also without an address: then the office learns which files to put there
    assert.ok(
      names.length === new Set(names).size && names.length >= 3 && names.every(name => /^(photo|logo)-[\da-f]{16}\.png$/.test(name)),
      names.join())
    if (web) {
      for (const name of names) {
        assert.ok(
          (await Promise.all([...people.keys()].map(folder => read(`${folder}/التوقيع.htm`)))).some(html => html.includes(name))
            || name.startsWith('photo-'),
          'a picture that nobody asks for')
      }
    }
    const book = Buffer.from(contacts).toString()
    assert.equal(book.match(/^BEGIN:VCARD\r$/gm).length, 5, 'nobody is missing in the phone book')
    assert.equal(book.match(/^END:VCARD\r$/gm).length, 5)
    assert.ok(book.includes('FN:Shafiq Mondal\r\n'), 'without an Arabic name he is there with the English one')
    const folder = `${web ? 'With' : 'Without'} a public folder for pictures`
    console.log(`${folder}: ${people.size} folders with ${zip.names.length} files, all as they should be.`)
  }

  // ---- one ZIP with everything
  const { zip: file, sizes, steps, begun, stopped } = await office.run("proof.everything(8, 'ar')"), zip = openZip(bytesOf(file))
  assert.deepEqual(
    zip.names,
    everyFile(
      'ar',
      [
        '0101 Waleed Al-Saffar وليد الصفار', '0102 Huda Al-Warraq هدى الوراق', '0103 Majed Al-Khayyat ماجد الخياط',
        '0104 Reem Al-Sarhan ريم السرحان', '0105 Adeel Rafiq عديل رفيق', '0106 Maha Al-Nahhas مها النحاس',
        '0107 Rowena Dizon روينا ديزون', '0108 Yousef Al-Attar يوسف العطار',
      ],
      2))
  assert.deepEqual(begun, Object.keys(sizes), 'the screen hears which entry comes next')
  let next = 0
  const real = Object.fromEntries(begun.map(entry => [entry, 0]))
  const HOLDS = {
    page: /^1 /, cards: /^2 .*بطاقات/, poster: /^2 .*لوحة/, greetings: /^3 /, folders: /^4 /, certificates: /^5 /,
    project: /zumala$/, contacts: /^6 .*vcf$/, list: /xlsx$/,
  }
  for (const name of zip.names) {
    while (!HOLDS[begun[next]].test(name)) next++
    real[begun[next]] += (await zip.read(name)).length
  }
  const wrongBy = entry => Math.abs(sizes[entry] / real[entry] - 1)
  for (const entry of begun) assert.ok(wrongBy(entry) < 0.15, `${entry}: said ${sizes[entry]}, is ${real[entry]}`)
  assert.ok(
    steps.every(({ share }, i) => share >= (steps[i - 1]?.share ?? 0)) && Math.abs(steps.at(-1).share - 1) < 1e-9,
    'the bar only moves forward, and ends at the end')
  assert.deepEqual(
    [...new Set(steps.map(({ what }) => what))],
    ['page', 'signature', 'card', 'greeting', 'folder', 'certificate'].filter(what => steps.some(step => step.what === what)))
  assert.deepEqual(
    steps.filter(({ what }) => what === 'card').map(({ done, all }) => `${done} of ${all}`),
    Array.from({ length: 8 }, (_, i) => `${i + 1} of 8`))
  assert.equal(stopped, 'AbortError', 'Stop is heard between two people')

  const pagesIn = async (from, name) => {
    const pdf = Buffer.from(await from.read(name)).toString('latin1')
    const boxes = pdf.matchAll(/\/Type\/Page\/.*?\/MediaBox\[0 0 ([\d.]+) ([\d.]+)\]/g)
    return [...boxes].map(([, w, h]) => [w, h].map(points => (points / 72) * 25.4))
  }
  const [[wide, high], ...more] = await pagesIn(zip, '2 للمطبعة/لوحة الفريق.pdf')
  assert.ok(!more.length && Math.abs(wide - 297) < 0.1 && high <= 420.1, `the poster is one sheet of A3: ${wide} x ${high} mm`)

  const some = openZip(bytesOf((await office.run("proof.everything(8, 'en', [2, 5], 'chat')")).zip))
  const two = ['0103 Majed Al-Khayyat ماجد الخياط', '0106 Maha Al-Nahhas مها النحاس']
  assert.deepEqual(some.names, everyFile('en', two, 0), 'only the people who are new')
  assert.equal((await pagesIn(some, '2 For the print shop/Staff cards.pdf')).length, 4, 'a front and a back for each of them')
  for (const name of two) {
    const sent = readPng(Buffer.from(await some.read(`3 For WhatsApp/${name}, Ramadan.png`)))
    assert.deepEqual([sent.w, sent.h], [1080, 1350], 'only the size that the office has chosen is sent on, so its name needs no word for it')
  }
  const within = Math.ceil(100 * Math.max(...begun.map(wrongBy)))
  console.log(`Everything in one ZIP: ${zip.names.length} files in 6 folders, sizes foretold within ${within} %, progress and stop work.`)

  assert.deepEqual(await office.run('proof.edges()'), [], 'a dark piece has no light line at its edge')

  if (!safari) { // Many people open a link behind the page that they are reading. A photo must not wait there until somebody looks at it.
    const { page: behind } = await openProof(browser, { behind: true }), { zip } = await behind.run("proof.everything(3, 'en')")
    assert.ok(openZip(bytesOf(zip)).names.length > 20 && await behind.run('document.hidden'))
    console.log('The same in a tab that nobody has looked at yet.')
  }

  for (const [name, { ground, pale = false, colours, size }] of Object.entries(LOGOS)) {
    const file = await readFile(new URL(`../files/logos/${name}`, import.meta.url), 'base64')
    const seen = await office.run(`proof.logoSeen('${file}', '${TYPES[name.split('.').at(-1)]}')`)
    assert.deepEqual([seen.ground, seen.pale, seen.colours.length], [ground, pale, colours.length], name)
    assert.ok(seen.size.every((pixels, i) => Math.abs(pixels - size[i]) <= 2), `${name} is ${seen.size} without its margin`)
    // A JPG changes every colour a little
    assert.ok(seen.colours.every((colour, i) => apart(colour, colours[i]) <= 3), `${name}: ${seen.colours}`)
  }
  console.log(`${Object.keys(LOGOS).length} logos: margin and white box are gone, and the colours are right.`)

  assert.equal(await office.run('typeof hacked'), 'undefined')
  assert.deepEqual(office.log, [])
  askedNobody(office)
} finally { await browser.close() }
