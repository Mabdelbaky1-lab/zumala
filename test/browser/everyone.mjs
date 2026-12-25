// Opens the page for everyone as a colleague would: finds a name, copies the signature, saves the greeting.
// One person in the list has a name that tries to be code.
//   node test/browser/everyone.mjs
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { chrome } from '../../tools/chrome.mjs'
import { readPng } from '../../tools/pixels.mjs'
import { PHONE_OF_2022 } from './old.ts'
import { askedNobody, openProof } from './open.mjs'

const STRANGER = {
  nameAr: '</script><img src=x onerror="hacked=1">',
  nameEn: `"><svg onload='hacked=1'>{{7*7}}--><!--`,
  titleEn: '=HYPERLINK("https://example.com")',
  titleAr: '${alert(1)}',
  number: 'S-4711', email: 'x@example.com"onmouseover="hacked=1', mobile: 'javascript:hacked=1',
}
const FILE = new URL('../../dist-proof/everyone.html', import.meta.url)
const shown = `[...document.querySelectorAll('.people li')].filter(li => !li.hidden)`
const buttonWith = text => `[...document.querySelectorAll('button')].find(b => b.textContent === '${text}')`
const type = (into, text) =>
  `(i => { i.value = ${JSON.stringify(text)}; i.dispatchEvent(new Event('input')); i.dispatchEvent(new Event('change')) })(${into})`
/** Does one of the hints or buttons begin with these words? */
const reads = pattern => `[...document.querySelectorAll('button, .hint')].some(e => ${pattern}.test(e.textContent))`
const pressed = `[...document.querySelectorAll('.shapes button')].map(b => b.getAttribute('aria-pressed'))`
const drawn = `document.querySelector('.picture canvas')`
const framed = `document.querySelector('iframe').style.height`
const samePicture = (a, b) => Buffer.from(readPng(a).pixels).equals(Buffer.from(readPng(b).pixels))

const browser = await chrome()
try {
  const { page: office } = await openProof(browser)

  for (const { web, more } of [{ web: true, more: { fonts: true } }, { web: false, more: { fonts: true, mobiles: true } }]) {
    const made = await office.run(`proof.everyone(${web}, ${JSON.stringify(STRANGER)}, ${JSON.stringify(more)})`)
    const bytes = Buffer.from(made.file, 'base64')
    const text = bytes.toString()
    await writeFile(FILE, bytes)
    const page = await browser.page(FILE.href)
    // It opens in the language of the browser
    if (await page.run(`document.documentElement.lang`) !== 'ar') await page.click(buttonWith('العربية'))

    // Huda taps her name before fonts and pictures are ready, and still gets everything.
    const huda = `[...document.querySelectorAll('.people button')].find(b => /Huda Al-Warraq/.test(b.textContent))`
    const quick = await browser.page(FILE.href, { first: `addEventListener('DOMContentLoaded', () => ${huda}.click())` })
    await quick.until(`${framed} && ${drawn}`)
    assert.equal(await quick.run(reads(/^(حفظ الشعار|Save logo)$/)), !web)
    assert.equal(await quick.run(reads(/^(المربع الرمادي|The grey field)/)), web)

    // What was not meant for everyone is not in the file: no staff number, no photo as it was uploaded, no mobile number unless
    // the office wants it.
    const list = JSON.stringify(
      JSON.parse(/<script[^>]* id="?data"?[^>]*>(.*?)<\/script>/s.exec(text)[1]),
      (_, value) => (/^data:/.test(value) ? '(a picture)' : value))
    assert.ok(list.includes('هدى الوراق') && !list.includes('0102') && !list.includes('S-4711') && !list.includes('.jpg'))
    assert.equal(list.includes('+966 00 123 4518'), !!more.mobiles)

    // Finding a name.
    const search = words =>
      page.run(`(${type(`document.querySelector('#search')`, words)}, ${shown}.map(li => li.querySelector('b').textContent))`)
    assert.equal(await page.run(`${shown}.length`), 31)
    assert.equal(await page.run(`document.querySelector('.count').textContent`), '31 موظفًا')
    assert.deepEqual(await search('هدي'), ['هدى الوراق'], 'found with another spelling')
    assert.deepEqual(await search('warraq  HUDA'), ['هدى الوراق'], 'found in the other language')
    assert.deepEqual(await search('nobody at all'), [])
    assert.deepEqual(await page.run(`[...document.querySelectorAll('.count, .count + .hint')].map(p => p.innerText)`), [
      'لا نتائج',
      'لا يوجد اسم فيه «nobody at all» جرّب كتابة أخرى، أو الحروف الأولى فقط.',
    ])
    await search('هدى')

    assert.equal(await page.run(`document.querySelector('h1 + p').textContent`), 'وستجد توقيع بريدك وتهنئة رمضان باسمك.')

    // The signature on the clipboard is letter by letter the one that the office made.
    await page.click(`${shown}[0].querySelector('button')`)
    await page.until(`${framed} && ${drawn}`) // nothing moves any more
    assert.deepEqual(
      await page.run(`[document.activeElement.tagName, document.querySelector('h1').textContent]`),
      ['H1', 'هدى الوراق'],
      'a screen reader says where one is')
    await page.run(`addEventListener('copy', ({ clipboardData }) => {
      copied = { html: clipboardData.getData('text/html'), text: clipboardData.getData('text/plain') }
    }), 1`)
    await page.click(buttonWith('نسخ التوقيع'))
    assert.deepEqual(await page.run('copied'), { html: made.withoutMobile.html, text: made.withoutMobile.text })
    assert.match(await page.run(`document.querySelector('.told').textContent`), /^نُسخ التوقيع/)
    assert.ok(await page.run(`!!${buttonWith('تم النسخ')}`))
    assert.equal(made.signature.html.includes('https://www.example.com/mail/'), web, 'pictures come from the public folder')
    assert.equal(await page.run(`!!${buttonWith('حفظ الشعار')}`), !web, 'without a folder the logo can be saved')
    assert.equal(
      await page.run(`[...document.querySelectorAll('.hint')].filter(p => p.textContent.startsWith('المربع الرمادي')).length`),
      web ? 1 : 0,
      'the grey field in place of the photo is explained')
    assert.deepEqual(
      await page.run(`[...document.querySelector('details').querySelectorAll('li b')].map(b => b.textContent)`),
      ['إعدادات', 'الحسابات', 'تواقيع', 'حفظ'],
      'the names of the menus can be found at a glance')
    assert.ok(await page.run(`!document.querySelector('details').textContent.includes('<')`))

    // Her own number: it is checked, it goes into her signature, and nowhere else. The button says "copy" again.
    await page.run(type(`document.querySelector('#mobile')`, '+966 00 123 451'))
    assert.match(await page.run(`document.querySelector('.problem').textContent`), /رقم/)
    await page.run(type(`document.querySelector('#mobile')`, '+966 00 123 4518'))
    assert.equal(await page.run(`document.querySelector('.problem').textContent`), '')
    await page.click(buttonWith('نسخ التوقيع'))
    assert.deepEqual(await page.run('copied'), { html: made.signature.html, text: made.signature.text })

    // The greeting that a colleague saves is the one of the office, pixel for pixel. In two shapes.
    const save = async label => { const file = page.file(); await page.click(buttonWith(label)); return file }
    const greeting = await save('حفظ الصورة')
    assert.equal(greeting.name, 'هدى الوراق.png')
    assert.ok(samePicture(greeting.data, Buffer.from(made.greeting, 'base64')))
    assert.ok(await page.run(`[...document.querySelectorAll('h2')].some(h2 => h2.textContent === 'تهنئة رمضان باسمك')`))
    await page.click(buttonWith('طولي'))
    await page.until(`${drawn}.height === 1920`)
    assert.deepEqual(await page.run(pressed), ['false', 'true'])
    const contact = await save('حفظ جهة الاتصال')
    assert.match(contact.data.toString(), /^BEGIN:VCARD\r\nVERSION:3.0\r\nN:الوراق;هدى\r\nFN:هدى الوراق\r\n/)
    if (!web) assert.equal(readPng((await save('حفظ الشعار')).data).perMetre, 7559, 'the logo is twice as sharp as it is shown')

    // Somebody who is not in the list writes the name on the greeting.
    await page.click(buttonWith('كل الأسماء'))
    await page.click(buttonWith('اكتبه بنفسك على التهنئة'))
    await page.until(drawn)
    await page.run(type(`document.querySelector('.fields input')`, 'أم سارة'))
    const own = await save('حفظ الصورة')
    assert.equal(own.name, 'أم سارة.png')
    assert.ok(!samePicture(own.data, greeting.data))
    await page.click(buttonWith('كل الأسماء'))

    // A name that tries to be code is a name.
    await search('{{7*7}}')
    await page.click(`${shown}[0].querySelector('button')`)
    await page.until(`${framed} && ${drawn}`)
    assert.deepEqual(await page.run(`[document.querySelector('h1').textContent, typeof hacked]`), [STRANGER.nameAr, 'undefined'])
    assert.equal(await page.run(`document.querySelectorAll('[src=x], svg, a[href^="javascript"]').length`), 0)
    assert.equal(
      await page.run(`document.querySelector('iframe').contentDocument.querySelectorAll('img[src=x], svg, [onmouseover]').length`),
      0)
    await page.click(buttonWith('كل الأسماء'))

    // Nothing left the page, and the browser would not have let it.
    assert.deepEqual(page.log, [])
    assert.deepEqual(page.asked.filter(address => !/^(data|blob):/.test(address)), [FILE.href])
    const sent = `fetch('https://example.com').then(() => 'sent', () => 'stopped')`
    const asPicture = `new Promise(done => Object.assign(new Image(), {
      onload: () => done('sent'), onerror: () => done('stopped'), src: 'https://example.com/a.png',
    }))`
    assert.deepEqual([await page.run(sent), await page.run(asPicture)], ['stopped', 'stopped'])
    assert.ok(page.log.length >= 2 && page.log.every(line => /Content Security Policy/.test(line)), page.log.join('\n'))

    // On a phone nothing has to be moved sideways, in both languages.
    await page.size(360, 740)
    for (const language of ['ar', 'en']) {
      const wide = `[document.documentElement.lang, document.documentElement.dir, document.documentElement.scrollWidth]`
      const fits = [language, language === 'ar' ? 'rtl' : 'ltr', 360]
      assert.deepEqual(await page.run(wide), fits)
      await page.run(`${shown}[0].querySelector('button').click(), 1`)
      await page.until(`${framed} && ${drawn}`)
      assert.deepEqual(await page.run(wide), fits, 'the page of a person fits, too')
      await page.run(`document.querySelector('main button').click(), document.querySelector('header button').click(), 1`)
    }
    const way = `${web ? 'With' : 'Without'} a public folder for pictures, ${more.mobiles ? 'with' : 'without'} mobile numbers`
    console.log(`${way}: all of it works. ${Math.round(bytes.length / 1024)} KB for 31 people.`)
  }

  // An older phone shows the same. One that is too old says so in both languages, instead of showing an empty page.
  const plain = await office.run(`proof.everyone(false, {}, { fonts: true })`)
  await writeFile(FILE, Buffer.from(plain.file, 'base64'))
  const older = await browser.page(FILE.href, { first: PHONE_OF_2022, mobile: true, w: 390, h: 844 })
  if (await older.run(`document.documentElement.lang`) !== 'ar') await older.click(buttonWith('العربية'))
  await older.run(type(`document.querySelector('#search')`, 'هدى'))
  await older.click(`${shown}[0].querySelector('button')`)
  await older.until(`${framed} && ${drawn}`)
  const saved = older.file()
  await older.click(buttonWith('حفظ الصورة'))
  assert.ok(samePicture((await saved).data, Buffer.from(plain.greeting, 'base64')))
  assert.match(
    await older.run(`[...document.querySelectorAll('.told')].at(-1).textContent`),
    /^الصورة في مجلد التنزيلات\. ولإضافتها إلى صورك/,
    'on a phone people look for it among their photos')
  assert.deepEqual(older.log, [])
  const tooOld = await browser.page(FILE.href, { first: 'delete Array.prototype.toReversed' })
  const seen = `[...document.querySelectorAll('body *')].filter(e => e.checkVisibility() && e.children.length === 0)`
  assert.deepEqual(await tooOld.run(`${seen}.map(e => [e.lang, e.dir])`), [['ar', 'rtl'], ['en', 'ltr']])
  assert.match(await tooOld.run('document.body.innerText'), /متصفحك قديم[^]*This browser is too old/)
  console.log('A phone from 2022 shows the same page, and an older one a sentence.')

  // An office that has chosen the upright greeting finds it on the page of its colleagues, too.
  const upright = await office.run(`proof.everyone(false, {}, { shape: 'upright' })`)
  await writeFile(FILE, Buffer.from(upright.file, 'base64'))
  const tall = await browser.page(FILE.href)
  await tall.click(`${shown}[0].querySelector('button')`)
  await tall.until(`${drawn}?.height === 1920`)
  assert.deepEqual(await tall.run(pressed), ['false', 'true'], 'and the two shapes stand in the same order')

  // After the day, the greeting is gone and the signature is still there.
  const late = await office.run(`proof.everyone(false, {}, { until: '2020-01-01' })`)
  await writeFile(FILE, Buffer.from(late.file, 'base64'))
  const page = await browser.page(FILE.href)
  assert.match(
    await page.run(`document.querySelector('h1 + p').textContent`),
    /^(Then copy your e-mail signature|وستجد توقيع بريدك)\.$/,
    'and nobody is promised one')
  await page.click(`${shown}[0].querySelector('button')`)
  await page.until(framed)
  assert.ok(await page.run(`!${drawn} && ${reads(/^(There is no greeting|لا توجد تهنئة)/)}`))
  console.log('After the last day the page has no greeting any more.')
} finally { await browser.close() }
