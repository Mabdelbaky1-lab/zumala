// A list, a saved file or a logo can come from a stranger. This test gives the real page names that try to be code, and looks
// at everything that comes out: the page itself, the page for the staff, the signatures, the contacts, the names of the files.
// It brings files that never end, and pictures that hold a program or the place where they were taken. Then it builds mistakes
// into the page, such as a tag that is not made harmless, and the same look has to find each of them.
//   npm run danger
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { PHRASES } from '../../src/lib/design.ts'
import { OCCASIONS } from '../../src/lib/occasions.ts'
import { FIELDS, OFFICE_FIELDS } from '../../src/lib/person.ts'
import { openProject, saveProject } from '../../src/lib/project.ts'
import { START } from '../../src/lib/settings.ts'
import { CERTIFICATE_WORDS } from '../../src/lib/words.ts'
import { crc32, openZip, ZipWriter } from '../../src/lib/zip.ts'
import { everyoneParts } from '../../tools/build.mjs'
import { putFile } from './open.mjs'
import { onStage } from './stage.mjs'
import { everyView } from './views.mjs'

// ---- the list of a stranger: whatever becomes an element <harm>, gets an attribute harm or runs as code can be found afterwards

const WORDS = [
  '<harm></harm><img src=x onerror=hacked=1>',
  '"><script>hacked=1</script><harm a="',
  '</script><script>hacked=1</script><harm>',
  '</title></style></noscript></textarea><svg onload=hacked=1><harm>',
  `' harm onmouseover='hacked=1' b='`,
  '" harm onmouseover="hacked=1" b="',
  '--><harm><!--',
  '{{constructor.constructor("hacked=1")()}}${hacked=1}',
  'javascript:hacked=1//@example.com',
  '=HYPERLINK("https://example.com","Huda")',
  'Huda\r\nEND:VCARD\r\nBEGIN:VCARD\r\nVERSION:3.0\r\nFN:Harm',
  '../../harm/\u202Egnp.exe',
  'CON.harm',
  'huda@example.com?bcc=harm@example.com',
]
const given = (names, from) => Object.fromEntries(names.map((name, i) => [name, WORDS[(i + from) % WORDS.length]]))
/** A picture that is a program. */
const PROGRAM = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500" onload="hacked=1"><script>hacked=1</script>'
  + '<image href="https://example.com/harm.png" width="9" height="9"/><rect width="300" height="300" fill="#0f5c5a"/></svg>')

/** Every field holds each of these words once. */
async function savedByStranger() {
  const people = WORDS.map((_, i) => ({ id: `p${i + 1}`, ...given(FIELDS, i) }))
  const office = { ...given(OFFICE_FIELDS, 3), pictureFolder: 'https://example.com/"><harm>' }
  const phrases = PHRASES.flatMap(phrase => [`${phrase}Ar`, `${phrase}En`])
  const places = [
    'signature',
    'card',
    ...OCCASIONS.map(day => `greeting.${day}`),
    ...Object.keys(CERTIFICATE_WORDS).map(kind => `certificate.${kind}`),
  ]
  const facts = given(['reason', 'course', 'place', 'hours'], 0), shown = { hidden: false }
  const settings = {
    ...START,
    texts: Object.fromEntries(places.map((place, i) => [place, given(phrases, i)])),
    changes: { 'signature.weave': { photo: shown, logo: shown } },
    certificate: { ...START.certificate, facts: { ar: facts, en: facts }, signer: 'p2', people: ['p1', 'p2'] },
  }
  const pictures = new Map([office.logo, people[0].photo].map(name => [name, { file: new Blob([PROGRAM]) }]))
  return bytesOf(await saveProject({ people, office, settings }, pictures))
}
const bytesOf = async blob => Buffer.from(await blob.arrayBuffer())

// ---- the look: what of these words has become more than a text

/** Runs in a window, and also looks into the frame with the preview of a signature, and into the tree of its own that it has on the staff page. */
const HARM = `(function all(root) {
  const harmful = 'harm, [harm], [onerror], [onload], [onmouseover], [src="x"]'
  const harmless = /^(https:|blob:|data:(image|font)\\/|tel:[+\\d]+$|mailto:[^?&]+(\\?subject=[^&]*)?$|[\\w./#?=-]+$)/
  const elements = [...root.querySelectorAll('*')]
  const links = elements.flatMap(e => ['href', 'src', 'action', 'formaction'].map(name => e.getAttribute(name)))
  return [
    ...elements.filter(e => e.matches(harmful)).map(e => 'an element: ' + e.outerHTML.slice(0, 60)),
    ...(root.defaultView && 'hacked' in root.defaultView ? ['code that ran'] : []),
    ...links.filter(link => link && !harmless.test(link)).map(link => 'a link: ' + link.slice(0, 60)),
    ...elements.flatMap(e => [e.contentDocument, e.shadowRoot].flatMap(inside => (inside ? all(inside) : []))),
  ]
})(document)`

/** Own pages of colleagues that were opened. */
let opened = 0
/** An HTML file, opened as somebody would. In the page for the staff every name is tried. */
async function harmInFile(bytes, browser) {
  const page = await browser.page(await putFile('danger.html', bytes)), found = await page.run(HARM)
  const names = `document.querySelectorAll('.names li button')`, count = await page.run(`${names}.length`)
  const all = await page.run(`(() => { try { return JSON.parse(document.querySelector('#data')?.textContent ?? '{}').people?.length ?? 0 } catch { return -1 } })()`)
  if (count !== all) found.push(all < 0 ? 'the data of the page has ended too early' : `${count} of ${all} people can be opened`)
  for (let i = count; i--;) {
    await page.run(`${names}[${i}].click()`)
    await page.until(`document.querySelector('.signature')?.shadowRoot.querySelector('table') && document.querySelector('.greeting img')?.naturalWidth`)
    found.push(...await page.run(HARM))
    await page.run(`document.querySelector('.back').click()`)
    await page.until(`${names}.length`)
  }
  opened += count
  found.push(...page.log)
  await page.close()
  return found
}

/** A name that Windows, macOS and a phone take as it stands, that stays in its folder, and that shows how it really ends. */
const isPlain = name =>
  name.split('/').length < 4
    && name.split('/').every(part => !/^[. ]|[. ]$|[\\:*?"<>|\p{Cc}\p{Cf}]|^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/iu.test(part))
const CONTACT = new RegExp(
  '^(BEGIN:VCARD\r\nVERSION:3\\.0\r\nN:.*\r\nFN:.*\r\n(ORG:.*\r\n)?(TITLE:.*\r\n)?'
  + '(TEL;TYPE=(CELL|WORK):\\+?\\d+\r\n)*(EMAIL:.*\r\n)?END:VCARD\r\n)+$')

/** Opens the saved file of the stranger. */
const openIn = (page, file) => page.play(async ({ store, files }, file) => {
  const { project, pictures } = await files['src/lib/project.ts'].openProject(Uint8Array.from(atob(file), letter => letter.charCodeAt(0)))
  await store.open(project, pictures)
}, file.toString('base64'))

/** Everything that the page gives away for this list, looked at file by file. */
async function harmIn(page, browser, parts) {
  const file = await page.play(async ({ store, files }, parts, ask) => {
    const { project, pictures } = store.toSave()
    const some = { only: ['p1', 'p2'] }
    const zip = await files['src/lib/package.ts'].packageZip(store.job(), {
      page: { parts, colour: project.settings.colour, mobiles: true, ask },
      cards: some,
      poster: true,
      greetings: {},
      folders: {},
      certificates: true,
      project: () => files['src/lib/project.ts'].saveProject(project, pictures), contacts: true, list: true,
    })
    return (await files['src/lib/browser.ts'].dataAddress(zip)).split(',')[1]
  }, parts, WORDS.at(-1))
  const zip = openZip(new Uint8Array(Buffer.from(file, 'base64')))
  const found = zip.names.filter(name => !isPlain(name)).map(name => `the name of a file: ${JSON.stringify(name)}`)
  for (const name of zip.names) {
    const bytes = await zip.read(name), text = new TextDecoder().decode(bytes), add = harm => found.push(`${name}: ${harm}`)
    if (/\.html?$/.test(name)) (await harmInFile(bytes, browser)).forEach(add)
    if (/\.vcf$/.test(name)
      && !(CONTACT.test(text) && text.match(/^BEGIN:VCARD\r$/gm).length === (name.startsWith('4') ? 1 : WORDS.length))) {
      add('more than its contacts')
    }
    if (/\.xlsx$/.test(name)
      && /<f\b|<c (?![^>]*t="inlineStr")/.test(new TextDecoder().decode(await openZip(bytes).read('xl/worksheets/sheet1.xml')))) {
      add('a formula')
    }
    if (/\.zumala$/.test(name)) assert.equal((await openProject(bytes)).project.people.length, WORDS.length)
  }
  return { files: zip.names.length, found }
}

/** Whoever sends an address of the letters decides what stands in the window: each of these words, as it is or written as an address. */
async function harmByAddress(open) {
  const page = await open({ at: '#letters=Huda' }), found = [], listOf = () => page.play(({ store }) => JSON.stringify(store.doc.people))
  const field = `document.querySelector('[data-key=letters-name]')`, before = await listOf()
  for (const word of [...WORDS, 'م'.repeat(100_000), '%', '\0'])
    for (const written of [encodeURIComponent(word), word]) {
      await page.run(`location.hash = 'letters=' + ${JSON.stringify(written)}`)
      await page.run('new Promise(done => setTimeout(done, 20))')
      found.push(...await page.run(HARM))
      const { shown, most, file } = await page.play(async (_, field) => {
        const name = document.querySelector(field).value
        return { shown: name, most: document.querySelector(field).maxLength, file: zumala.files['src/lib/files.ts'].fileName(name, '.png') }
      }, '[data-key=letters-name]')
      if (shown.length > most) found.push(`too long: ${shown.length}`)
      if (!isPlain(file)) found.push(`the name of a file: ${JSON.stringify(file)}`)
    }
  assert.equal(await page.run(`${field}.value`), 'هدى الوراق', 'what cannot be read opens the window as usual')
  assert.equal(await listOf(), before, 'the list stays as it is')
  found.push(...page.log.splice(0))
  await page.close()
  return found
}

// ---- files that never end, and pictures that hold a program

/** A black picture with so many points on each side. With 30,000 it has 110 KB, and 3.6 GB when a browser unpacks it. */
function blackPicture(side) {
  const number = value => { const bytes = Buffer.alloc(4); bytes.writeUInt32BE(value); return bytes }
  const chunk = (name, data) => {
    const all = Buffer.concat([Buffer.from(name), data])
    return Buffer.concat([number(data.length), all, number(crc32(all))])
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', Buffer.concat([number(side), number(side), Buffer.from([1, 0, 0, 0, 0])])),
    chunk('IDAT', deflateSync(Buffer.alloc((side / 8 + 1) * side))),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
async function workbook(sheet) {
  const zip = new ZipWriter()
  await zip.add({
    name: 'xl/workbook.xml',
    data: '<workbook xmlns:r="r"><sheets><sheet name="A" sheetId="1" r:id="r"/></sheets></workbook>',
  })
  await zip.add({ name: 'xl/worksheets/sheet1.xml', data: sheet })
  return bytesOf(await zip.finish())
}
const cell = (at, text) => `<c r="${at}" t="str"><v>${text}</v></c>`
const MANY = text => `"${text}",`.repeat(20) + '\n'
/** All cells between the first and the last one are one, and hold the same words. */
const MERGED = `<worksheet><sheetData><row r="1">${cell('A1', 'Huda '.repeat(60))}</row>`
  + `<row r="10000">${cell('A10000', 'Huda')}</row></sheetData><mergeCell ref="A1:GR10000"/></worksheet>`
/** What it is, and what the page has to answer. */
const FILES = {
  'a ZIP that grows to 200 MB': [await workbook(`<worksheet>${' '.repeat(200_000_000)}</worksheet>`), 'big'],
  'one long text in two million cells': [await workbook(MERGED), 'big'],
  'a CSV with a million rows': [Buffer.from('Name\n' + 'Huda\n'.repeat(1_000_000)), 'big'],
  'a CSV with one endless cell': [Buffer.from('Name\n' + '#'.repeat(8_000_000)), 'no-names'],
  'a CSV of addresses that are none': [Buffer.from(MANY('a' + '@.'.repeat(140) + ' b').repeat(1000)), 'no-names'],
  'a CSV of quotes that never close': [Buffer.from('Name\n' + '"a\n'.repeat(300_000)), 'big'],
  'a photo with 64 million points': [blackPicture(8000), 'taken', 'photo'],
  'a photo with 900 million points': [blackPicture(30_000), 'photo', 'photo'],
  'the same as a logo': [blackPicture(30_000), 'logo', 'logo'],
  'a text that calls itself a photo': [Buffer.from('no picture'), 'photo', 'photo'],
  'a logo with a program in it': [PROGRAM, 'taken', 'logo', 'image/svg+xml'],
  'the same as a photo': [PROGRAM, 'taken', 'photo', 'image/svg+xml'],
  'a logo with a web page in it': [
    Buffer.from('<s:svg xmlns:s="http://www.w3.org/2000/svg" width="9" height="9"><s:foreignObject/></s:svg>'),
    'logo',
    'logo',
    'image/svg+xml',
  ],
}
/** What an office brings on a normal day: the longest list that is allowed, and a photo as large as from a good phone. */
const USUAL = { list: Buffer.from('Name,Mobile\n' + 'Huda,0522000967\n'.repeat(9_999)), photo: blackPicture(4000) }
const PATIENCE = 20 // Nothing may take longer than so many usual lists or photos
/**
 * Opens a list, or a picture for a photo or the logo. Gives the reason why it was refused, and how long that took: the quickest
 * of three attempts, because a busy computer holds up one of them, and a file that is too much for the page holds up all three.
 */
const bring = (page, file, as = 'list', type = '') => page.play(async ({ store, files }, file, as, type) => {
  const { openList, mainSheet } = files['src/lib/list.ts']
  const bytes = Uint8Array.from(atob(file), letter => letter.charCodeAt(0))
  let answer, ms = Infinity
  for (let attempt = 0; attempt < 3; attempt++) {
    const start = performance.now()
    answer = await (as === 'list' ? openList(bytes).then(mainSheet) : store.putPicture(new Blob([bytes], { type }), as)).then(
      () => 'taken',
      error => error.trouble ?? String(error))
    ms = Math.min(ms, performance.now() - start)
  }
  return { answer, ms }
}, file.toString('base64'), as, type)

/** A photo as a phone saves it, with a note that says where it was taken. */
const PLACE = 'GPS 24.7136 46.6753'
function photoFromPhone() {
  const photo = readFileSync(new URL('../files/rowena.jpg', import.meta.url)), note = Buffer.from(`\xff\xe1..Exif\0\0${PLACE}`, 'latin1')
  note.writeUInt16BE(note.length - 2, 2)
  return Buffer.concat([photo.subarray(0, 2), note, photo.subarray(2)])
}
/** Whether that note is still in the picture that the page keeps and gives away. */
const knowsPlace = (page, as) => page.play(async ({ store }, file, as, place) => {
  const name = await store.putPicture(new Blob([Uint8Array.from(atob(file), letter => letter.charCodeAt(0))]), as)
  return (await store.pictures.get(name).file.text()).includes(place)
}, photoFromPhone().toString('base64'), as, PLACE)

/** Places that keep a stranger's words harmless, each with the mistake that somebody could make there. */
const MISTAKES = {
  'a tag that is not made harmless': ['src/lib/html.ts', 'escape(String(value))', 'String(value)'],
  'data that can end its script': ['src/lib/html.ts', '/[<\\u2028\\u2029]/g', '/[\\u2028\\u2029]/g'],
  'a link that holds more than an address': ['src/lib/html.ts', `/^[^\\s@<>"'&?]+@[^\\s@<>"'&?]+\\.[a-z]{2,}$/i`, '/^\\S+@\\S+$/'],
  'a file name that leads out of its folder': ['src/lib/files.ts', `.replace(/[\\\\/:*?"<>|]+/g, ' ')`, ''],
}

await onStage(async ({ open, goPublic, browser }) => {
  const parts = await everyoneParts(), file = await savedByStranger()

  for (const lang of ['ar', 'en']) {
    const page = await open({ lang })
    const shows = name => page.run(`document.body.textContent.includes(${JSON.stringify(name)})`)
    const hasList = await shows('هدى الوراق')
    await openIn(page, file)
    await everyView(page, async view => assert.deepEqual(await page.run(HARM), [], `the page in ${lang}, ${view}`))
    if (hasList) assert.ok(await shows(WORDS[0]), 'the words are there, as words')
    const { files, found } = await harmIn(page, browser, parts)
    assert.deepEqual(found, [])
    assert.ok(opened >= WORDS.length, 'each of them was opened on the staff page')
    opened = 0
    console.log(`${lang === 'ar' ? 'In Arabic' : 'In English'}: ${WORDS.length} strangers whose names are code, on the page and in ${
      files} files. They are only words.`)
  }

  assert.deepEqual(await harmByAddress(open), [])
  console.log(`${WORDS.length} addresses of the letters with code in them: only a name in the field, never too long.`)

  const page = await open(), list = await bring(page, USUAL.list), photo = await bring(page, USUAL.photo, 'photo')
  assert.deepEqual([list.answer, photo.answer], ['taken', 'taken'])
  for (const [name, [bytes, expected, as, type]] of Object.entries(FILES)) {
    const { answer, ms } = await bring(page, bytes, as, type), most = PATIENCE * (as ? photo : list).ms
    assert.ok(answer === expected && ms < most, `${name}: ${answer} after ${Math.round(ms)} ms. It should be ${expected}, in less than ${
      Math.round(most)} ms`)
  }
  assert.deepEqual(await page.run(HARM), [])
  for (const as of ['photo', 'logo']) assert.ok(!await knowsPlace(page, as), `the ${as} still says where it was taken`)
  console.log(`${Object.keys(FILES).length} files that never end or that hold a program: refused, or harmless, and none holds up the page.`)

  await goPublic([['src/app/more/letters.ts', `signs.setAttribute('aria-label', `, `signs.insertAdjacentHTML('beforeend', name); void (`]])
  assert.ok((await harmByAddress(open)).length, 'nobody has noticed a name that is written as HTML')
  for (const [name, change] of Object.entries(MISTAKES)) {
    await goPublic([change])
    const page = await open()
    await openIn(page, file)
    const { found } = await harmIn(page, browser, parts)
    assert.ok(found.length, `nobody has noticed ${name}`)
    // With this mistake the frame around the signature has the last word, and the browser says that it has stopped a script there. A picture
    // that a stranger wanted is not on the server, and that is said, too, by a browser that is quick enough
    assert.ok(page.log.every(line => /sandboxed|404 \(Not Found\)/.test(line)), page.log.join('\n'))
    page.log.length = 0
    console.log(`With ${name}: ${found.length} places found, such as “${found[0].slice(0, 120)}”.`)
  }
})
