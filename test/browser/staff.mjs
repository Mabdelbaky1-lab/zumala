// Opens the staff page as a colleague would: finds a name, copies the signature, saves the greeting. On a computer, a tablet and a
// phone, on a slow and on an old one, from a file and from a web address, in both languages. One person has a name that tries to be code.
//   node test/browser/staff.mjs
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { everyoneParts } from '../../tools/build.mjs'
import { chrome } from '../../tools/chrome.mjs'
import { readPng } from '../../tools/pixels.mjs'
import { contrast } from '../../src/lib/colour.ts'
import { EVERYONE as SAY, PROGRAMS } from '../../src/lib/say.ts'
import { PHONE_OF_2022 } from './old.ts'
import { openProof, putFile } from './open.mjs'

const STRANGER = {
  nameAr: '</script><img src=x onerror="hacked=1">',
  nameEn: `"><svg onload='hacked=1'>{{7*7}}--><!--`,
  titleEn: '=HYPERLINK("https://example.com")',
  titleAr: '${alert(1)}',
  number: 'S-4711', email: 'x@example.com"onmouseover="hacked=1', mobile: 'javascript:hacked=1',
}
const COMPUTER = { w: 1280, h: 860 }, TABLET = { w: 820, h: 1180, mobile: true }, PHONE = { w: 390, h: 844, mobile: true }

/** The day of the design, so that nothing here depends on the day of the test. */
const CLOCK = `{
  const real = Date, shift = new real(2026, 11, 24, 9) - real.now()
  Date = class extends real {
    constructor(...given) { super(...(given.length ? given : [real.now() + shift])) }
    static now() { return real.now() + shift }
  }
}
`
/** What the device does with a picture that somebody shares. refuse: the name of the error with which it says no. */
const SHARING = `
Object.assign(Navigator.prototype, {
  canShare: ({ files }) => files.length === 1 && files[0].type === 'image/png',
  share: async ({ files: [file] }) => { if (window.refuse) throw new DOMException('No', refuse); shared = file },
})
`

// ---- What the test looks at, as code for the page

const quoted = JSON.stringify
const rows = `[...document.querySelectorAll('.names li button')]`
const row = name => `${rows}.find(row => row.textContent.includes(${quoted(name)}))`
const button = words => `[...document.querySelectorAll('button')].find(b => b.offsetParent && b.textContent === ${quoted(words)})`
const wordsOf = find => `document.querySelector(${quoted(find)})?.innerText.trim()`
const reads = words => `document.body.innerText.includes(${quoted(words)})`
const picture = `document.querySelector('.greeting img')`
const drawn = `${picture}?.complete && ${picture}.naturalWidth === 1080`
const signature = `document.querySelector('.signature').shadowRoot`
const signed = `!!${signature}?.querySelector('table')`
const shapes = `[...document.querySelectorAll('[name=shape]')].map(one => one.checked)`
const tab = `document.querySelector('[role=tab][aria-selected=true]')?.textContent`
const focused = `document.activeElement`
const mobile = `document.querySelector('#mobile')`, search = `document.querySelector('#search')`
const language = `document.querySelector('header button')`
/** The parts of the own page as they are read, and as they are seen from top to bottom. */
const order = `(all => [all, [...all].sort((a, b) => a.top - b.top)].map(parts => parts.map(({ what }) => what).join(' ')))(
  [...document.querySelectorAll('h1, .greeting, .steps')]
    .map(e => ({ what: e.className || 'name', top: e.getBoundingClientRect().top })))`
/** Every word that somebody sees, with its language. */
const seen = `[...document.querySelectorAll('body *')]
  .filter(e => e.checkVisibility() && !e.children.length && e.textContent.trim())
  .map(e => [e.closest('[lang]').lang, e.textContent.trim()])`

/** Whom these tests open, a part of a name that several people have, and a name that nobody has. */
const SAMPLE = { en: ['Huda Al-Warraq', 'al-k', 'Suad'], ar: ['هدى الوراق', 'هد', 'سعاد'] }
const samePicture = (a, b) => Buffer.from(readPng(a).pixels).equals(Buffer.from(readPng(b).pixels))
const SHOTS = new URL('../../dist-shots/', import.meta.url)

const browser = await chrome()
try {
  await mkdir(SHOTS, { recursive: true })
  const { page: office } = await openProof(browser)
  let count = 0
  /** Makes a staff page as the office does. Gives also what the office itself has, to compare. wanted: see outputs.ts. */
  const make = async (wanted = {}) => {
    const made = await office.run(`proof.everyone(${quoted(wanted)})`), bytes = Buffer.from(made.file, 'base64')
    return { ...made, bytes, file: await putFile(`staff-${++count}.html`, bytes) }
  }
  /** Opens it for somebody whose browser speaks this language. moves: with the small movements that a computer can switch off. */
  const open = async (address, { lang = 'en', first = '', moves = false, before, ...how } = {}) => {
    const page = await browser.page('about:blank', { ...COMPUTER, lang, zone: 'Asia/Riyadh', first: CLOCK + first, ...how })
    const features = [{ name: 'prefers-reduced-motion', value: moves ? 'no-preference' : 'reduce' }]
    await page.tell('Emulation.setEmulatedMedia', { features })
    await before?.(page)
    await page.goto(address)
    return {
      ...page,
      /** Writes letter by letter over what stands in a field. */
      async write(find, words) {
        await page.click(find)
        await page.run(`${focused}.select()`)
        await page.key('Delete')
        await page.type(words)
      },
      /** Opens the page of somebody and waits until it is complete. */
      async own(name) {
        await page.click(row(name))
        await page.until(`${signed} && (${drawn} || !document.querySelector('.greeting'))`)
      },
      async names() {
        await page.click(`document.querySelector('.back')`)
        await page.until(`${rows}.length`)
      },
      async shot(name) {
        await page.run(`document.fonts.ready.then(() => 1)`)
        const [content, window] = await page.run(`[document.documentElement.scrollWidth, document.documentElement.clientWidth]`)
        assert.ok(content <= window, `${name} is ${content} px wide in a window of ${window} px`)
        await writeFile(new URL(`staff-${name}.png`, SHOTS), await page.photo())
      },
    }
  }

  // ---- From the name to the mail and to the greeting. With a public folder for pictures and without one.

  for (const { web, mobiles } of [{ web: true, mobiles: false }, { web: false, mobiles: true }]) {
    const made = await make({ web, mobiles, stranger: STRANGER }), page = await open(made.file, { lang: 'ar' })
    const find = async typed => {
      await page.write(search, typed)
      return page.run(`${rows}.map(row => row.querySelector('b').textContent)`)
    }
    const save = async label => { const file = page.file(); await page.click(button(label)); return file }
    assert.equal(await page.run('document.documentElement.lang'), 'ar', 'it opens in the language of the browser')
    assert.equal(await page.run(`${focused}.id`), 'search', 'somebody at a computer can type at once')

    // Huda taps her name before fonts and pictures are ready, and still gets everything.
    const quick = await open(made.file, { first: `addEventListener('DOMContentLoaded', () => ${row('Huda Al-Warraq')}.click())` })
    await quick.until(`${signed} && ${drawn}`)
    assert.equal(await quick.run(`!!${button('Save logo')}`), !web)
    assert.equal(await quick.run(reads(SAY.photo.en)), web)
    await quick.close()

    // Finding a name.
    assert.equal(await page.run(`${rows}.length`), 31)
    assert.equal(await page.run(wordsOf('.count')), '31 موظفًا')
    assert.equal(await page.run(wordsOf('.lead')), 'وستجد توقيع بريدك وتهنئة رمضان باسمك.')
    assert.deepEqual(await find('هدي'), ['هدى الوراق'], 'found with another spelling')
    assert.deepEqual(await find('warraq  HUDA'), ['هدى الوراق'], 'found in the other language')
    assert.deepEqual(await find('nobody at all'), [])
    assert.equal(await page.run(wordsOf('.count')), 'لا نتائج')
    assert.equal(await page.run(wordsOf('.nobody h2')), 'لا يوجد اسم فيه «nobody at all»')
    assert.equal(await page.run(wordsOf('.nobody p')), SAY.tryAgain.ar)
    assert.deepEqual(await find('هدى'), ['هدى الوراق'])

    // The signature on the clipboard is letter by letter the one that the office made.
    await page.own('هدى الوراق')
    assert.deepEqual(
      await page.run(`[${focused}.tagName, ${focused}.textContent]`),
      ['H1', 'هدى الوراق'],
      'a screen reader says where one is')
    await page.run(`addEventListener('copy', ({ clipboardData }) => {
      copied = { html: clipboardData.getData('text/html'), text: clipboardData.getData('text/plain') }
    }), 1`)
    await page.click(button('نسخ التوقيع'))
    assert.deepEqual(await page.run('copied'), { html: made.withoutMobile.html, text: made.withoutMobile.text })
    assert.equal(await page.run(`document.querySelector('.steps [role=status]').textContent`), SAY.said.ar)
    assert.ok(await page.run(`!!${button('تم النسخ')}`))
    assert.equal(await page.run(wordsOf('.steps .next h2')), 'لصقه في برنامج البريد', 'what comes next is marked')
    assert.equal(made.signature.html.includes('https://www.example.com/mail/'), web, 'pictures come from the public folder')
    assert.equal(await page.run(`!!${button('حفظ الشعار')}`), !web, 'without a folder the logo can be saved')
    assert.equal(await page.run(reads(SAY.photo.ar)), web, 'the grey field in place of the photo is explained')
    assert.deepEqual(
      await page.run(`[...document.querySelectorAll('[role=tabpanel] li b')].map(b => b.textContent)`),
      ['إعدادات', 'الحسابات', 'تواقيع', 'حفظ'],
      'the names of the menus can be found at a glance')
    assert.ok(await page.run(`!document.querySelector('[role=tabpanel]').textContent.includes('<')`))

    // Her own number: it is checked, it goes into her signature, and nowhere else. The button says "copy" again.
    const hint = `document.querySelector('#hint').textContent`, isWrong = `${mobile}.getAttribute('aria-invalid')`
    assert.equal(await page.run(`${mobile}.value`), mobiles ? '+966 00 123 4518' : '')
    await page.write(mobile, '+966 00 123 451')
    assert.ok(await page.run(`!!${button('نسخ التوقيع')} && !document.querySelector('.next')`))
    assert.equal(await page.run(isWrong), 'false', 'nobody is told off while still typing')
    await page.key('Tab')
    await page.until(`${isWrong} === 'true'`)
    assert.match(await page.run(hint), /^رقم الجوال هذا تنقصه خانة\./)
    assert.equal(await page.run(isWrong), 'true')
    await page.until(`!!document.querySelector('.ring')`)
    await page.click(mobile)
    await page.key('End')
    await page.type('8')
    assert.deepEqual(await page.run(`[${hint}, ${isWrong}]`), [mobiles ? SAY.mobileHintIn.ar : SAY.mobileHint.ar, 'false'])
    await page.until(`!document.querySelector('.ring')`)
    const inside = `${button('نسخ التوقيع')}.lastChild`
    assert.ok(
      await page.run(`(before => { ${mobile}.blur(); return before === ${inside} })(${inside})`),
      'whoever leaves the field by pressing the button presses something that stays: Safari forgets a press on what is replaced')
    await page.click(button('نسخ التوقيع'))
    assert.deepEqual(await page.run('copied'), { html: made.signature.html, text: made.signature.text })
    await page.click(`document.querySelector('#tab-phone')`)
    await page.click(button('نسخ كنص عادي'))
    assert.deepEqual(await page.run('copied'), { html: '', text: made.signature.text })

    // The greeting that a colleague saves is the one of the office, pixel for pixel. In two shapes.
    const greeting = await save('حفظ الصورة')
    assert.equal(greeting.name, 'هدى الوراق.png')
    assert.ok(samePicture(greeting.data, Buffer.from(made.greeting, 'base64')))
    assert.equal(await page.run(wordsOf('.greeting h2')), 'تهنئة رمضان باسمك')
    assert.match(await page.run(`${picture}.alt`), /^تهنئة رمضان باسمك: .*مبارك عليكم الشهر.*Ramadan Mubarak.*هدى الوراق/)
    await page.click(`document.querySelectorAll('[name=shape]')[1]`)
    await page.until(`${picture}.naturalHeight === 1920`)
    assert.deepEqual(await page.run(shapes), [false, true])
    const contact = await save('حفظ جهة الاتصال')
    assert.deepEqual([contact.name, contact.data.toString()], ['هدى الوراق.vcf', made.contact])
    if (!web) assert.equal(readPng((await save('حفظ الشعار')).data).perMetre, 7559, 'the logo is twice as sharp as it is shown')

    // Somebody who is not in the list writes the name on the greeting.
    await page.names()
    assert.equal(await page.run(`${search}.value`), '')
    await find('أم سا')
    await page.click(button('اكتبه بنفسك على التهنئة'))
    await page.until(drawn)
    assert.equal(await page.run(`!!document.querySelector('.signature')`), false, 'a typed name gets no signature')
    const field = `document.querySelector('.fields input')`
    assert.equal(await page.run(`${field}.value`), 'أم سا', 'what was typed already stands there')
    await page.write(field, 'أم سارة')
    await page.until(`/أم سارة/.test(${picture}.alt) && ${drawn}`)
    const own = await save('حفظ الصورة')
    assert.equal(own.name, 'أم سارة.png')
    assert.ok(!samePicture(own.data, greeting.data))
    await page.names()

    // A name that tries to be code is a name.
    await find('{{7*7}}')
    await page.click(`${rows}[0]`)
    await page.until(`${signed} && ${drawn}`)
    assert.deepEqual(await page.run(`[document.querySelector('h1').textContent, typeof hacked]`), [STRANGER.nameAr, 'undefined'])
    const harm = quoted('[src=x], [onload], [onerror], [onmouseover], a[href^="javascript"]')
    assert.deepEqual(await page.run(`[document, ${signature}].map(root => root.querySelectorAll(${harm}).length)`), [0, 0])

    // Nothing left the page, and the browser would not have let it.
    assert.deepEqual(page.log, [])
    assert.deepEqual(page.asked.filter(address => !/^(data|blob):/.test(address)), [made.file])
    const sent = `fetch('https://example.com').then(() => 'sent', () => 'stopped')`
    const asPicture = `new Promise(done => Object.assign(new Image(), {
      onload: () => done('sent'), onerror: () => done('stopped'), src: 'https://example.com/a.png',
    }))`
    assert.deepEqual([await page.run(sent), await page.run(asPicture)], ['stopped', 'stopped'])
    assert.ok(page.log.length >= 2 && page.log.every(line => /Content Security Policy/.test(line)), page.log.join('\n'))
    await page.close()
    console.log(`${web ? 'With' : 'Without'} a public folder for pictures, ${mobiles ? 'with' : 'without'} mobile numbers: all of it works.`)
  }

  // ---- What an office with 30 people hands out at the start: a signature without a picture

  const usual = await make({ inMail: [] })
  assert.ok(usual.bytes.length < 900 * 1024, `${usual.bytes.length} bytes for 30 people are too many`)

  // The greeting comes first on a phone, below the signature on a tablet, beside it on a computer. Read as it is seen.
  for (const [how, expected, open_, acts] of [
    [COMPUTER, 'name steps greeting', 'Outlook', ['Save picture', 'Share']],
    [TABLET, 'name steps greeting', 'Outlook', ['Share', 'Save picture']],
    [PHONE, 'name greeting steps', 'Phone', ['Share', 'Save picture']],
  ]) {
    const page = await open(usual.file, { ...how, first: SHARING })
    assert.equal(await page.run(`${focused}.id === 'search'`), how === COMPUTER, 'on a phone the keyboard would cover the names')
    await page.own('Huda Al-Warraq')
    assert.deepEqual(await page.run(order), [expected, expected])
    const beside = `document.querySelector('.greeting').getBoundingClientRect().x
      > document.querySelector('.steps').getBoundingClientRect().right`
    assert.equal(await page.run(beside), how === COMPUTER)
    assert.equal(await page.run(tab), open_, 'the steps for the program that somebody has at hand')
    const buttons = `[...document.querySelectorAll('.greeting button')]`
    assert.deepEqual(await page.run(`${buttons}.map(b => b.textContent)`), acts)
    assert.equal(await page.run(`${buttons}[0].classList.contains('main')`), how !== COMPUTER, 'on a phone people share')
    await page.close()
  }

  // "Share" and "Save picture" hand over the file that stands on the page.
  const phone = await open(usual.file, { ...PHONE, first: SHARING })
  await phone.own('Huda Al-Warraq')
  const saved = phone.file()
  await phone.click(button('Save picture'))
  assert.equal(await phone.run(`document.querySelector('.greeting [role=status]').textContent`), SAY.savedOnPhone.en)
  await phone.click(button('Share'))
  await phone.until('window.shared')
  const shared = await phone.run(`shared.arrayBuffer().then(all => [shared.name, btoa(String.fromCharCode(...new Uint8Array(all)))])`)
  const { name, data } = await saved
  assert.deepEqual(shared, [name, data.toString('base64')])
  await phone.run(`refuse = 'AbortError'`) // somebody has closed the list of programs again
  const nothing = phone.file(1).then(() => 'a file', () => 'nothing')
  await phone.click(button('Share'))
  assert.equal(await nothing, 'nothing')
  await phone.run(`refuse = 'NotAllowedError'`)
  const instead = phone.file()
  await phone.click(button('Share'))
  assert.equal((await instead).name, 'Huda Al-Warraq.png', 'when the device refuses, the picture is saved')

  // The way back of a phone leads to the names, to the same place, and not out of the page.
  await phone.run('history.back()')
  await phone.until(`${rows}.length === 30`)
  assert.ok(await phone.run(`${focused} === ${row('Huda Al-Warraq')}`))
  await phone.run('history.forward()')
  await phone.until(`document.querySelector('h1').textContent === 'Huda Al-Warraq'`)
  await phone.close()
  const plainPhone = await open(usual.file, { ...PHONE, first: 'delete Navigator.prototype.canShare; delete Navigator.prototype.share' })
  await plainPhone.own('Huda Al-Warraq')
  assert.deepEqual(await plainPhone.run(`[...document.querySelectorAll('.greeting button')].map(b => b.textContent)`), ['Save picture'])
  await plainPhone.close()
  console.log('The greeting comes first on a phone, and is shared or saved as it stands there.')

  // ---- What somebody has typed stays, in the other language and when the phone is turned

  const turned = await open(usual.file, PHONE)
  await turned.write(search, 'warraq')
  await turned.click(language)
  assert.deepEqual(await turned.run(`[${search}.value, ${rows}.length, document.dir, ${focused} === ${language}]`), ['warraq', 1, 'rtl', true])
  await turned.own('هدى الوراق')
  await turned.write(mobile, '+966 00 123 451')
  await turned.key('Tab')
  await turned.until(`${mobile}.getAttribute('aria-invalid') === 'true'`) // the hint gets longer, and what is below it moves
  await turned.click(`document.querySelector('#tab-gmail')`)
  await turned.click(language)
  await turned.until(`${signed} && ${drawn}`)
  assert.deepEqual(await turned.run(`[${mobile}.value, ${tab}]`), ['+966 00 123 451', 'Gmail'])
  assert.match(await turned.run(wordsOf('#hint')), /^This mobile number is one digit short\./)
  assert.match(await turned.run(`${signature}.textContent`), /\+966\s00\s123\s451/)
  await turned.run(`${mobile}.focus()`)
  await turned.size(844, 390)
  await turned.until(`${order}[0] === 'name steps greeting'`)
  assert.deepEqual(await turned.run(`[${mobile}.value, ${focused}.id, ${tab}]`), ['+966 00 123 451', 'mobile', 'Gmail'])
  await turned.names()
  await turned.own('Reem')
  assert.equal(await turned.run(`${mobile}.value`), '', 'the number of one person is not the number of the next')
  await turned.close()

  // ---- With the keys alone

  for (const lang of ['en', 'ar']) {
    const page = await open(usual.file, { lang }), at = () => page.run(`${rows}.indexOf(${focused})`)
    await page.type(lang === 'en' ? 'al-k' : 'هد')
    const found = await page.run(`${rows}.length`)
    assert.ok(found > 1 && found < 10)
    await page.key('Enter')
    assert.equal(await at(), 0, 'with several names the first one is only offered')
    await page.key('ArrowDown')
    assert.equal(await at(), 1)
    await page.key('ArrowUp')
    await page.key('ArrowUp')
    assert.equal(await page.run(`${focused}.id`), 'search')
    await page.write(search, 'warraq huda')
    await page.key('Enter')
    await page.until(`${signed} && ${drawn}`)
    await page.key('Tab')
    assert.equal(await page.run(`${focused}.id`), 'mobile', 'the first thing to do comes first')
    await page.run(`document.querySelector('#tab-outlook').focus()`)
    const names = PROGRAMS.map(program => program.name[lang]), [onward, backward] = lang === 'en' ? ['Right', 'Left'] : ['Left', 'Right']
    for (const [key, expected] of [[`Arrow${onward}`, names[1]], [`Arrow${backward}`, names[0]], ['End', names[3]], ['Home', names[0]]]) {
      await page.key(key)
      assert.deepEqual(await page.run(`[${tab}, ${focused}.textContent]`), [expected, expected])
    }
    await page.key('Tab')
    assert.equal(await page.run(`${focused}.name`), 'shape', 'the four programs are one stop of the Tab key')
    await page.run(`document.querySelector('h1').focus()`)
    await page.key('Tab', { shift: true })
    await page.key('Enter')
    await page.until(`${rows}.length === 30`)
    assert.equal(await page.run(`${focused}.id`), 'search')
    await page.close()
  }

  // ---- Twelve people see all names at once and need no field

  const few = await make({ inMail: [], count: 12 }), small = await open(few.file)
  assert.deepEqual(await small.run(`[${rows}.length, !!${search}, ${quoted('')}]`), [12, false, ''])
  await small.run(`${rows}[0].focus()`)
  await small.key('ArrowDown')
  assert.equal(await small.run(`${rows}.indexOf(${focused})`), 1)
  await small.click(button(SAY.write.en))
  await small.until(drawn)
  await small.close()
  const thirteen = await open((await make({ count: 13 })).file)
  assert.ok(await thirteen.run(`!!${search}`))
  await thirteen.close()
  console.log('Typed words stay, the keys are enough, and a short list has no field.')

  // ---- A slow line: the names are there before the fonts, and the greeting waits for them

  let release
  const slow = createServer((request, answer) => {
    const cut = usual.bytes.lastIndexOf('<style>')
    answer.writeHead(200, { 'content-type': 'text/html' })
    if (request.url === '/no-scripts') return answer.writeHead(200).end()
    answer.write(usual.bytes.subarray(0, cut))
    release = () => answer.end(usual.bytes.subarray(cut))
  })
  await new Promise(ready => slow.listen(Number(process.env.PORT ?? 0), 'localhost', ready))
  const patient = await open('about:blank', PHONE)
  void patient.goto(`http://localhost:${slow.address().port}/`)
  await patient.until(`${rows}.length === 30`)
  assert.equal(await patient.run('document.readyState'), 'loading')
  await patient.run(`${row('Huda Al-Warraq')}.click()`)
  assert.equal(await patient.run(`!!(${drawn})`), false)
  release()
  await patient.until(`${signed} && ${drawn}`)
  const late = patient.file()
  await patient.click(button('Save picture'))
  assert.ok(samePicture((await late).data, Buffer.from(usual.greeting, 'base64')), 'and it is drawn with the right letters')
  assert.deepEqual(patient.log, [])
  await patient.close()
  slow.close()
  slow.closeAllConnections()
  console.log('On a slow line the names come before the fonts.')

  // ---- Other letters on the greeting: their font is in the file, and nobody else has to carry it

  const fontsIn = ({ bytes }) => [...new Set([...bytes.toString().matchAll(/@font-face\{font-family:"([^"]+)"/g)].map(([, name]) => name))].sort()
  assert.deepEqual(fontsIn(usual), ['Alyamama', 'Readex Pro'])
  for (const [letters, font] of [['hand', 'Aref Ruqaa'], ['kufi', 'Reem Kufi']]) {
    const made = await make({ letters, inMail: [] }), page = await open(made.file)
    assert.deepEqual(fontsIn(made), ['Alyamama', font, 'Readex Pro'].sort())
    await page.own('Huda Al-Warraq')
    const file = page.file()
    await page.click(button('Save picture'))
    const { data } = await file
    assert.ok(samePicture(data, Buffer.from(made.greeting, 'base64')), `a colleague gets the greeting in ${font} that the office has seen`)
    assert.ok(!samePicture(data, Buffer.from(usual.greeting, 'base64')), `${font} looks like the usual letters`)
    assert.deepEqual(page.log, [])
    await page.close()
  }
  console.log('Handwritten letters and Kufi lie in the file only when the office has chosen them.')

  // ---- A preview that runs no scripts, and a browser that is too old, say what to do

  const bothSay = ({ ar, en }) => [['ar', ar], ['en', en]]
  const above = [['en', 'Ghaima Shades'], ['ar', 'غيمة للمظلات']]
  const preview = await open(usual.file, {
    ...PHONE,
    before: page => page.tell('Emulation.setScriptExecutionDisabled', { value: true }),
  })
  assert.deepEqual((await preview.run(seen)).sort(), [...above, ...bothSay(SAY.plain)].sort())
  await preview.shot('without-scripts-phone')
  await preview.close()
  const strict = createServer((_, answer) => {
    answer.writeHead(200, { 'content-type': 'text/html', 'content-security-policy': "script-src 'none'" }).end(usual.bytes)
  })
  await new Promise(ready => strict.listen(Number(process.env.PORT ?? 0), 'localhost', ready))
  const folder = await open(`http://localhost:${strict.address().port}/`)
  assert.deepEqual((await folder.run(seen)).sort(), [...above, ...bothSay(SAY.plain)].sort(), 'a folder in the cloud can forbid them, too')
  await folder.shot('without-scripts')
  await folder.close()
  strict.close()
  strict.closeAllConnections()

  const tooOld = await open(usual.file, { ...PHONE, first: 'delete Array.prototype.toReversed' })
  assert.deepEqual((await tooOld.run(seen)).sort(), [...above, ...bothSay(SAY.old)].sort())
  await tooOld.shot('too-old-phone')
  await tooOld.close()

  // A phone from 2022 shows the same as every other one.
  const older = await open(usual.file, { ...PHONE, lang: 'ar', first: PHONE_OF_2022 })
  await older.own('هدى الوراق')
  const fromOlder = older.file()
  await older.click(button('حفظ الصورة'))
  assert.ok(samePicture((await fromOlder).data, Buffer.from(usual.greeting, 'base64')))
  assert.deepEqual(older.log, [])
  await older.close()
  console.log('A phone from 2022 shows the same page. An older one, and a preview without scripts, show a sentence.')

  // ---- An office that has chosen the upright greeting finds it on the page of its colleagues, too

  const upright = await open((await make({ shape: 'upright' })).file)
  await upright.own('Huda Al-Warraq')
  assert.deepEqual(await upright.run(`[${picture}.naturalHeight, ...${shapes}]`), [1920, false, true])
  assert.ok(await upright.run(reads(SAY.shapeNote.en)))
  await upright.close()

  // ---- Nobody answers questions: then the page asks none

  for (const ask of ['', 'reem@example.com']) {
    const page = await open((await make({ ask })).file)
    await page.own('Huda Al-Warraq')
    assert.equal(await page.run(reads(SAY.wrong.en)), !!ask)
    await page.close()
  }

  // ---- The size for a chat is offered only by an office that has chosen it, and then there are three

  const conversation = await make({ shape: 'chat', inMail: [] })
  for (const lang of ['en', 'ar']) {
    const page = await open(conversation.file, { lang, h: 980, scale: 1.5 }), [huda] = SAMPLE[lang]
    const high = async h => { await page.until(`${picture}.naturalHeight === ${h}`); return page.run(shapes) }
    await page.own(huda)
    assert.deepEqual(await high(1350), [false, true, false], 'the one that the office has chosen is shown first')
    assert.deepEqual(
      await page.run(`[...document.querySelectorAll('.shapes label')].map(label => label.textContent)`),
      [SAY.square[lang], SAY.chat[lang], SAY.upright[lang]])
    assert.ok(await page.run(reads(SAY.allShapesNote[lang])) && !await page.run(reads(SAY.shapeNote[lang])))
    await page.shot(`three-sizes-${lang}`)
    const file = page.file()
    await page.click(button(SAY.save[lang]))
    assert.ok(samePicture((await file).data, Buffer.from(conversation.greeting, 'base64')), 'a colleague gets what the office has seen')
    const [onward, backward] = lang === 'en' ? ['ArrowRight', 'ArrowLeft'] : ['ArrowLeft', 'ArrowRight']
    await page.run(`document.querySelector('[name=shape]:checked').focus()`)
    await page.key(onward)
    assert.deepEqual(await high(1920), [false, false, true], 'the keys go the way in which the words are read')
    await page.key(backward)
    await page.key(backward)
    assert.deepEqual(await high(1080), [true, false, false])
    for (const [i, height] of [1080, 1350, 1920].entries()) {
      await page.click(`document.querySelectorAll('[name=shape]')[${i}]`)
      await high(height)
      const file = page.file()
      await page.click(button(SAY.save[lang]))
      assert.equal(readPng((await file).data).h, height, 'what is saved is what is seen')
    }
    assert.deepEqual(page.log, [])
    await page.close()

    for (const [w, h] of [[390, 844], [320, 640]]) {
      const phone = await open(conversation.file, { ...PHONE, w, h, scale: 2, lang, first: SHARING })
      await phone.own(huda)
      const areas = await phone.run(`[...document.querySelectorAll('.shapes label')].map(label => {
        const { width, height } = label.getBoundingClientRect()
        return [width, height]
      })`)
      assert.ok(areas.length === 3 && areas.every(area => area.every(side => side >= 44)), `a finger hits each of them: ${areas}`)
      await phone.run(`document.querySelector('.shapes').scrollIntoView({ behavior: 'instant', block: 'center' })`)
      await phone.shot(`three-sizes-phone-${w}-${lang}`)
      await phone.close()
    }
  }
  console.log('Three sizes when the office has chosen the one for a chat, two otherwise.')

  // ---- Two people with the same name and the same job: the address says who is who

  const { nameAr, nameEn, titleAr, titleEn } = usual.people.find(({ id }) => id === 'p8')
  const twins = await make({ inMail: [], changes: { p8: { email: 'y.attar@example.com' }, p11: { nameAr, nameEn, titleAr, titleEn, email: 'yousef.attar@example.com' } } })
  for (const [lang, comma] of [['en', ', '], ['ar', '، ']]) for (const how of [COMPUTER, PHONE]) {
    const page = await open(twins.file, { ...how, lang }), [name, title] = lang === 'en' ? [nameEn, titleEn] : [nameAr, titleAr]
    await page.write(search, name)
    assert.deepEqual(
      (await page.run(`${rows}.map(row => row.querySelector('small').innerText)`)).sort(),
      [`${title}${comma}y.attar`, `${title}${comma}yousef.attar`])
    await page.click(`${rows}.find(row => row.textContent.includes('yousef.attar'))`)
    await page.until(`${signed} && ${drawn}`)
    assert.equal(await page.run(wordsOf('.strip .mail')), 'yousef.attar@example.com', 'also on a phone, where nobody else needs it')
    await page.shot(`namesakes-${how.w}-${lang}`)
    await page.names()
    await page.write(search, 'huda')
    assert.ok(!(await page.run(`${rows}[0].innerText`)).includes('huda@'))
    await page.close()
  }

  // ---- After the last day the greeting is gone and the signature is still there

  const last = await make({ inMail: [], until: '2026-12-24' }), over = await make({ inMail: [], until: '2026-12-23' })
  const still = await open(last.file)
  await still.own('Huda Al-Warraq')
  assert.ok(await still.run(drawn), 'on the last day it is offered')
  await still.close()
  for (const lang of ['en', 'ar']) {
    const page = await open(over.file, { lang })
    assert.equal(await page.run(wordsOf('.lead')), lang === 'en' ? 'Then copy your e-mail signature.' : 'وستجد توقيع بريدك.')
    await page.write(search, 'Suad')
    assert.equal(await page.run(`!!${button(SAY.write[lang])}`), false, 'and nobody is promised one')
    await page.write(search, 'Huda')
    await page.key('Enter')
    await page.until(signed)
    assert.ok(await page.run(`!document.querySelector('.greeting') && ${reads(SAY.noGreeting[lang])}`))
    await page.shot(`after-the-day-${lang}`)
    await page.close()
  }
  console.log('After the last day the page has no greeting any more.')

  // ---- Whoever gets the file can open it and look into it. What is not meant for everyone is not there, wherever it stood in the list.

  const HIDDEN = '052 2000 967', harmless = { phone: HIDDEN, photo: 'my-holiday.jpg', number: 'RY-0120' }
  const beside = { // where a mobile number stands in real lists. In place of the own one it would even be in the signature.
    p4: { phone: '011 200 0001 / 0522000110' }, p5: { phone: '0522000111 (mobile)' }, p6: { phone: '+91 98765 00001' }, p7: { phone: '052200011' },
    p8: { ext: '0522000112' }, p9: { titleEn: 'Driver, 0522000113' }, p10: { phone: '011 200 0009' }, p11: { phone: '7771' }, p12: { phone: '9200 00001' },
  }
  for (const web of [true, false]) {
    const { bytes, people } = await make({ web, changes: { p3: harmless, ...beside } }), text = bytes.toString()
    const data = JSON.parse(/<script type="application\/json" id="data">(.*?)<\/script>/s.exec(text)[1])
    const words = quoted(data, (_, value) => (/^data:/.test(value) ? '(a picture)' : value))
    const digits = value => value.replace(/\D/g, '')
    for (const { id, number, mobile, photo } of people) {
      if (number) assert.ok(!words.includes(number), `the staff number ${number} is in the file`)
      if (photo) assert.ok(!text.includes(photo.length > 3 ? photo : `"${photo}"`), `the name of the photo ${photo} is in the file`)
      if (mobile) assert.ok(!digits(words).includes(digits(mobile).slice(-9)), `the mobile number of ${id} is in the file`)
      assert.ok(!words.includes(`"${id}"`), `our own number ${id}, which says when somebody was added, is in the file`)
    }
    for (const part of ['0522000110', '0522000111', '9876500001', '052200011', '0522000112', '0522000113']) {
      assert.ok(!digits(words).includes(part), `${part}, which may be a mobile number, is in the file`)
    }
    const phones = data.people.flatMap(({ phone }) => phone ?? [])
    assert.ok(['011 200 0009', '7771', '9200 00001'].every(phone => phones.includes(phone)), 'a landline, an extension and a service number are')
    assert.ok(!digits(words).includes('522000967'), 'a mobile number that stood in the column for the office phone is in the file')
    assert.deepEqual(Object.keys(data.pictures).filter(name => data.pictures[name].data), ['logo'], 'only the logo is in the file')
    assert.ok(data.people.length === 30 && data.people.every(({ mobile }) => !mobile))
    assert.equal(data.office.pictureFolder, undefined)
  }
  const open_ = await make({ mobiles: true })
  assert.ok(open_.bytes.toString().includes('+966 00 123 4518'), 'the same search does find a number that the office has put in')
  const notice = usual.bytes.toString().split('<!--').at(-1)
  for (const part of ['Mohamed Abdelbaky', 'Project Nayuki', 'Readex Pro Project Authors', 'Alyamama Project Authors', 'Aref Ruqaa Project Authors', 'SIL OPEN FONT LICENSE', 'PERMISSION & CONDITIONS']) {
    assert.ok(notice.includes(part), `the licences at the end of the file do not name ${part}`)
  }
  console.log('No photo, no staff number and no mobile number is in the file, and it carries the licences of its fonts and its code.')

  // ---- Whatever colour the office has, every word can be read

  for (const colour of ['#1c50a8', '#ffd400', '#ffffff', '#000000', '#ed1c24', '#9adbb4', '#808080', '#5a2d82', '#0a7d4f']) {
    const style = /:root\{(--brand.*?)\}/.exec((await make({ count: 2, colour })).bytes.toString())[1]
    const at = Object.fromEntries(style.split(';').map(one => /^--(\w+):(.*)$/.exec(one)?.slice(1) ?? []))
    for (const [words, ground, need] of [
      ['onBrand', at.brand, 4.5], ['quietOnBrand', at.brand, 4.5], ['strong', at.ground, 4.5], ['quiet', at.ground, 4.5],
      ['quiet', at.bar, 4.5], ['quiet', '#ffffff', 4.5], ['wrong', at.ground, 4.5], ['edge', at.ground, 3],
    ]) {
      const has = contrast(at[words], ground)
      assert.ok(has >= need, `${words} ${at[words]} on ${ground} has ${has.toFixed(2)} for an office in ${colour}`)
    }
  }
  console.log('Every word can be read in nine colours of an office.')

  // ---- Pictures for the eye, in both languages

  const withLogo = await make({ inMail: ['logo'] })
  for (const lang of ['en', 'ar']) {
    const [huda, part, none] = SAMPLE[lang]
    const big = await open(usual.file, { lang, scale: 1.5 }), told = name => big.shot(`${name}-${lang}`)
    await told('find')
    await big.write(search, none)
    await told('no-such-name')
    await big.write(search, 'huda warraq')
    await big.key('Enter')
    await big.until(`${signed} && ${drawn}`)
    await big.size(1280, 980, 1.5)
    await told('own')
    await big.write(mobile, '+966 00 123 451')
    await big.key('Tab')
    await big.until(`!!document.querySelector('.ring')`)
    await told('one-digit-short')
    await big.write(mobile, '+966 00 123 4518')
    await big.click(button(SAY.copy[lang]))
    await told('copied')
    await big.close()

    const logo = await open(withLogo.file, { lang, scale: 1.5, h: 980 })
    await logo.own(huda)
    await logo.shot(`with-logo-${lang}`)
    await logo.close()
    const tablet = await open(usual.file, { lang, ...TABLET, first: SHARING })
    await tablet.own(huda)
    await tablet.shot(`tablet-${lang}`)
    await tablet.close()

    const small = await open(usual.file, { lang, ...PHONE, scale: 2, first: SHARING })
    await small.write(search, part)
    await small.shot(`phone-find-${lang}`)
    await small.write(search, none)
    await small.click(button(SAY.write[lang]))
    await small.until(drawn)
    await small.shot(`phone-write-${lang}`)
    await small.names()
    await small.own(huda)
    await small.run('scrollTo(0, 0)')
    await small.shot(`phone-greeting-first-${lang}`)
    await small.run(`document.querySelector('.steps').scrollIntoView({ behavior: 'instant' })`)
    await small.shot(`phone-own-${lang}`)
    await small.size(320, 640, 2)
    await small.until('document.documentElement.scrollWidth === 320') // the signature follows in the next frame
    await small.shot(`phone-320-${lang}`)
    await small.close()
  }
} finally { await browser.close() }
