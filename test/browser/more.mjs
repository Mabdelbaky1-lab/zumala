// Certificates, a picture in the signature, the place of a photo, the window with the letters and the calendar, in the real page and in
// both languages: with a real mouse and a real keyboard, and with the files that come out.
//   node test/browser/more.mjs
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { TEXTS } from '../../src/app/texts.ts'
import { FILE_NAMES, TROUBLE } from '../../src/lib/index.ts'
import { onStage } from './stage.mjs'

/**
 * A small desk, so that this test needs no other part: the piece in the middle, and beside it the place for a slip, always the same
 * one and drawn again after every change of the store.
 */
const desk = ({ store, more, h, fill, paint }) => {
  const isWide = matchMedia('(min-width: 1280px)').matches, size = isWide ? '324px;overflow:hidden auto' : '100%'
  const colours = '--focus:var(--ink);background:#fff;color:var(--ink)'
  const slip = h('aside', { style: `width:${size};flex:none;padding:18px 20px 22px;${colours}` })
  const piece = h('div', { style: 'flex:1;display:grid;place-items:center' })
  const draw = () => {
    const { doc, view, pictures } = store, person = doc.people.find(({ id }) => id === view.person)
    const shown = store.pages(person).find(({ design }) => design.kind === view.tab)
    fill(piece, shown && paint(shown.page, pictures, { signature: 380, card: 250, greeting: 400, certificate: 660 }[view.tab], ''))
    if (view.slip === 'certificate') more.certificateSlip(slip)
    else if (view.slip === 'crop') more.crop(slip, person)
    else if (view.slip === 'signature') more.signaturePicture(slip)
    else fill(slip)
  }
  const direction = isWide ? 'row' : 'column' // on a phone the slip stands below the piece
  piece.style.zoom = Math.min(1, innerWidth / 700)
  const place = h('main', { class: 'desk', style: `display:flex;flex-direction:${direction};padding:64px 0 0` }, piece, slip)
  document.querySelector('#desk').replaceWith(place)
  for (const what of ['doc', 'view', 'pictures']) store.on(what, draw)
  draw()
}
const MAIN = 'document.querySelector("main")'
const at = key => `document.querySelector('[data-key="${key}"]')`
/** Writes into a field from its beginning, in the place of what stood there. */
async function write(page, key, text) {
  await page.click(at(key))
  await page.run(`${at(key)}.select()`)
  await page.type(text)
  await page.key('Tab')
}
/** What stands on the piece of the shown person now: the id of a part → its words. */
const printed = (page, kind) => page.play(({ store }, kind) => {
  const { doc, view } = store, person = doc.people.find(({ id }) => id === view.person)
  const { page } = store.pages(person).find(({ design }) => design.kind === kind)
  const lines = {}
  for (const { kind, id, lines: all } of page.items) if (kind === 'text') lines[id] = all.map(({ text }) => text).join(' ').replace(/\u00a0/g, ' ')
  return lines
}, kind)
const settingsOf = (page, name) => page.play(({ store }, name) => store.doc.settings[name], name)

await onStage(async ({ open }) => {
  for (const lang of ['ar', 'en']) {
    const T = TEXTS[lang], c = T.slips.certificate, page = await open({ lang }), slip = name => page.control(name, MAIN)
    await page.play(desk)

    // ---- A certificate: what somebody types stands on it at once
    await page.play(({ store }) => {
      const { settings } = store.doc
      store.change({ settings: { ...settings, certificate: { ...settings.certificate, people: ['p2', 'p4', 'p6'] } } })
      store.show({ tab: 'certificate' })
    })
    await page.shot(`46-certificate-thanks-${lang}`)
    assert.deepEqual(await printed(page, 'certificate').then(({ afterAr, afterEn }) => [afterAr, afterEn]), [
      'على الجهد المخلص والعطاء المتميّز، مع أطيب التمنيات بدوام التوفيق والنجاح.', 'for the care and hard work. It made a difference.',
    ], 'nothing is typed yet, and it is a whole sentence')
    await write(page, 'certificate-reason-ar', 'افتتاح الفرع الجديد')
    await page.click(slip(c.kinds.attended))
    await write(page, 'certificate-course-ar', 'السلامة عند العمل على ارتفاع')
    await write(page, 'certificate-course-en', 'Working safely at height')
    await write(page, 'certificate-place-en', 'Riyadh')
    await write(page, 'certificate-hours', '16 h')
    assert.equal(await page.run(`${at('certificate-hours')}.value`), '16', 'what is no number is not taken')
    await page.click(slip(c.kinds.finished))
    const both = await printed(page, 'certificate')
    assert.deepEqual([both.afterAr, both.afterEn], [
      'دورة «السلامة عند العمل على ارتفاع» بنجاح بتاريخ 24 ديسمبر 2026، بعد 16 ساعة من التدريب.',
      'successfully completed the course “Working safely at height” on 24 December 2026, after 16 hours of training.',
    ])
    await page.shot(`46-certificate-course-${lang}`)
    await page.click(slip(c.kinds.thanks))
    assert.match((await printed(page, 'certificate')).afterAr, /في افتتاح الفرع الجديد/, 'what was typed for another kind is still there')
    await page.click(slip(c.kinds.finished))

    // Who signs, on which day, in which style and in which languages
    await page.run(`(e => { e.value = 'p2'; e.dispatchEvent(new Event('change')) })(${at('certificate-signer')})`)
    assert.equal((await printed(page, 'certificate')).signerEn, 'Huda Al-Warraq')
    await page.run(`(e => { e.value = '2027-01-05'; e.dispatchEvent(new Event('change')) })(${at('certificate-date')})`)
    assert.match((await printed(page, 'certificate')).afterEn, /on 5 January 2027/)
    await page.click(slip(T.slips.look.styles.axis))
    await page.click(slip(T.slips.signature.en))
    await page.click(slip(T.slips.greeting.hand))
    await page.until(`${at('certificate-hand')}.checked && document.fonts.check('20px "Aref Ruqaa"')`)
    assert.partialDeepStrictEqual(await settingsOf(page, 'certificate'), {
      kind: 'finished', look: 'axis', version: 'en', hand: true, signer: 'p2', date: '2027-01-05', people: ['p2', 'p4', 'p6'],
    })
    assert.equal((await printed(page, 'certificate')).afterAr, undefined)

    // A part that was hidden on the certificate comes back from the slip
    await page.play(({ store }) => {
      const { changeParts } = zumala.files['src/lib/index.ts'], design = store.designs().find(({ kind }) => kind === 'certificate')
      store.change({ settings: changeParts(store.doc.settings, design, 'logo', { hidden: true }) })
    })
    await page.click(slip(T.slips.part.hidden(1)))
    assert.deepEqual((await settingsOf(page, 'changes'))['certificate.axis'], {})

    // Everybody who was ticked gets one page of A4 on its side
    const pdf = await page.play(async ({ store }) => {
      const { printPdf } = zumala.files['src/lib/index.ts']
      return new TextDecoder('latin1').decode(await (await printPdf(store.job(), 'certificate')).arrayBuffer())
    })
    assert.deepEqual(pdf.match(/MediaBox ?\[[^\]]*\]/g).map(box => box.match(/[\d.]+/g).map(Number).slice(2).map(Math.round)), [
      [842, 595], [842, 595], [842, 595],
    ])
    await page.close()

    // ---- On a phone
    const phone = await open({ lang, w: 390, h: 844, mobile: true })
    await phone.play(desk)
    await phone.play(({ store }) => store.show({ tab: 'certificate' }))
    await phone.shot(`30-phone-certificate-${lang}`)
    await phone.click(slip(c.chosen(0)))
    assert.equal(await phone.play(({ store }) => store.view.place), 'list')
    await phone.close()

    // ---- A photo: for one person where it lies, for everybody its frame
    const card = await open({ lang }), inCard = name => card.control(name, MAIN), crop = T.slips.crop
    await card.play(desk)
    await card.play(({ store }) => { store.show({ tab: 'card' }); store.show({ part: { page: 'front', id: 'photo' } }) })
    await card.shot(`08-photo-of-one-person-${lang}`)
    const place = () => card.play(({ store }) => {
      const person = store.doc.people[1], photo = store.pictures.get(person.photo)
      const { crop } = store.pages(person)[1].page.items.find(({ id }) => id === 'photo')
      return { crop, w: photo.w, h: photo.h, zoom: photo.zoom ?? 1 }
    })
    await card.run(`(e => { e.focus(); e.value = 200; e.dispatchEvent(new Event('input')) })(${at('crop-zoom')})`)
    const near = await place()
    assert.equal(near.zoom, 2)
    await card.run(`${at('crop-place')}.focus()`)
    await card.key('ArrowRight')
    assert.ok((await place()).crop.x < near.crop.x, 'the photo goes where the arrow points')
    assert.equal(await card.run('document.activeElement.dataset.key'), 'crop-place', 'the focus stays')
    for (const [key, times] of [['ArrowLeft', 200], ['ArrowDown', 200]]) for (let i = 0; i < times; i++) await card.run(
      `${at('crop-place')}.dispatchEvent(new KeyboardEvent('keydown', { key: '${key}', shiftKey: true }))`)
    const end = await place()
    assert.ok(end.crop.x >= 0 && end.crop.y >= 0, 'no empty edge')
    assert.ok(end.crop.x + end.crop.w <= end.w + 0.1 && end.crop.y + end.crop.h <= end.h + 0.1, 'no empty edge')
    assert.ok(Math.abs(end.crop.x + end.crop.w - end.w) < 1 && end.crop.y < 1, 'and it goes as far as the photo goes')
    const [x, y] = await card.run(`(({ x, y, width }) => [x + width / 2, y + width / 2])(${at('crop-place')}.getBoundingClientRect())`)
    const mouse = (type, x, y) => card.tell('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: 1, clickCount: 1 })
    await mouse('mousePressed', x, y)
    for (const by of [10, 20, 40]) await mouse('mouseMoved', x + by, y)
    await mouse('mouseReleased', x + 40, y)
    const pulled = (await place()).crop.x, onScreen = await card.run(`${at('crop-place')}.clientWidth`)
    assert.ok(Math.abs((end.crop.x - pulled) / end.crop.w - 40 / (onScreen * 226 / 330)) < 0.01, 'the photo stays under the finger')
    await mouse('mouseMoved', x + 80, y)
    assert.equal((await place()).crop.x, pulled, 'and stops when it is let go')
    const placed = await card.play(({ store }) => [...store.pictures].filter(([, { zoom, middle }]) => zoom || middle).length)
    assert.equal(placed, 1, 'only one person')
    const over = `(({ backgroundColor, mixBlendMode }) => [backgroundColor, mixBlendMode])(getComputedStyle(document.querySelector('.d-chosen')))`
    assert.deepEqual(await card.run(over), ['rgba(0, 0, 0, 0)', 'normal'], 'the frame leaves the colours of the photo alone')
    assert.equal(await card.run(`${at('crop-width')}.value`), lang === 'ar' ? '43.5\u00a0مم' : '43.5\u00a0mm')
    await card.click(at('crop-width−'))
    assert.match(await card.run(`${at('crop-width')}.value`), /^43\s/)
    await card.click(inCard(crop.shapes.circle))
    await card.shot(`47-corners-of-a-photo-${lang}`)
    assert.ok(await card.run(`!!${at('crop-top')} && !!${at('crop-side')}`), 'a photo that stands free can be moved')
    await write(card, 'crop-top', '٦')
    assert.match(await card.run(`${at('crop-top')}.value`), /^6\s/, 'digits of an Arabic keyboard')
    await write(card, 'crop-top', '-')
    assert.match(await card.run(`${at('crop-top')}.value`), /^6\s/, 'what is no number is gone')
    await card.click(inCard(crop.shapes.square))
    await card.click(at('crop-hide'))
    assert.deepEqual(await card.play(({ store }) => {
      const { page } = store.pages(store.doc.people[1])[1]
      return [store.view.slip, page.items.some(({ id }) => id === 'photo')]
    }), ['card', false])
    await card.play(({ store }) => { store.undo(); store.show({ person: 'p7' }); store.show({ part: { page: 'front', id: 'photo' } }) })
    await card.run(at('crop-new')) // Rowena has no photo yet
    assert.equal(await card.run(`${at('crop-new')}.innerText`), crop.add)
    assert.ok(!(await card.run(`!!${at('crop-place')}`)))
    const files = new URL('../files/', import.meta.url), file = `${at('crop-new')}.nextSibling`
    await card.choose(file, fileURLToPath(new URL('rowena.jpg', files)))
    await card.until(at('crop-place'))
    await card.choose(file, fileURLToPath(import.meta.url)) // no picture at all
    await card.until(`document.querySelector('.toast')`)
    assert.ok((await card.run(`document.querySelector('.toast').innerText`)).includes(TROUBLE.photo('more.mjs').reason[lang]))
    assert.ok(await card.run(`!!${at('crop-place')}`), 'the photo that was there stays')

    // The same slip for a greeting, where the photo is rounded and off at the start
    await card.play(({ store }) => { store.show({ tab: 'greeting' }); store.show({ part: { page: 'square', id: 'photo' } }) })
    await card.click(inCard(T.slips.part.hidden(1)))
    await card.shot(`photo-on-greeting-${lang}`)
    assert.deepEqual(await card.run(`[${at('corners-round')}.checked, ${at('crop-hide')}.innerText]`), [true, crop.hideAllGreetings])
    await card.click(at('crop-hide'))
    assert.deepEqual((await settingsOf(card, 'changes'))['greeting.cloth'], {}, 'as designed, so nobody is new')
    await card.close()

    // ---- A picture in the signature is only there when everybody can find it
    const mail = await open({ lang }), inMail = name => mail.control(name, MAIN), s = T.slips.signature
    await mail.play(desk)
    await mail.play(({ store }) => store.show({ tab: 'signature' }))
    const copied = () => mail.play(async ({ store }) => {
      const { isWebFolder, signaturesOf } = zumala.files['src/lib/index.ts'], { office, people } = store.doc
      return (await signaturesOf(store.job(), isWebFolder(office.pictureFolder) ? 'web' : 'none')).of(people[1]).html
    })
    await mail.click(inMail(s.pictures.logo))
    assert.doesNotMatch(await copied(), /<img/)
    for (const no of ['http://example.com/mail/', 'our web site']) {
      await write(mail, 'signature-folder', no)
      assert.equal(await mail.run(`${at('signature-folder')}.getAttribute('aria-invalid')`), 'true', no)
      assert.ok((await mail.run(`document.querySelector('#m-folder').innerText`)).includes(s.folderWrong))
      assert.doesNotMatch(await copied(), /<img/)
    }
    await mail.shot(`signature-refused-${lang}`)
    await write(mail, 'signature-folder', 'https://example.com/mail/')
    await mail.shot(`42-signature-with-a-picture-${lang}`)
    const addresses = [...(await copied()).matchAll(/src="https:\/\/example\.com\/mail\/([^"]+)"/g)].map(([, name]) => name)
    assert.equal(addresses.length, 1)
    await mail.click(inMail(s.folderSave))
    const zip = await mail.file()
    assert.equal(zip.name, `${FILE_NAMES[lang].pictures}.zip`)
    for (const name of addresses) assert.ok(Buffer.from(zip.data).includes(name), `${name} is in the file`)
    await mail.play(({ store }) => store.change({ settings: { ...store.doc.settings, signature: { look: 'axis' } } }))
    assert.match(await copied(), /<img/, 'another style keeps the choice')
    await mail.click(inMail(s.pictures.photo))
    await mail.click(inMail(crop.shapes.circle))
    await mail.shot(`signature-photo-${lang}`)
    await mail.click(inMail(s.pictures.none))
    assert.doesNotMatch(await copied(), /<img/)

    // ---- The five days as a file for the calendar
    await mail.play(({ more }) => more.calendar())
    const calendar = await mail.file(), lines = new TextDecoder().decode(calendar.data).replace(/\r\n /g, '').split('\r\n')
    assert.equal(calendar.name, `${T.slips.greeting.calendarFile}.ics`)
    const of = name => lines.filter(line => line.startsWith(name)).map(line => line.slice(name.length))
    assert.deepEqual(of('DTSTART;VALUE=DATE:'), ['20270208', '20270222', '20270309', '20270516', '20270923'])
    assert.deepEqual(of('SUMMARY:'), ['ramadan', 'founding', 'fitr', 'adha', 'national'].map(day => T.slips.greeting.occasions[day]))
    assert.deepEqual(of('TRIGGER:'), Array(5).fill('-P7D'))
    await mail.close()
  }

  // ---- The letters: any name becomes a band
  for (const lang of ['ar', 'en']) {
    const T = TEXTS[lang], l = T.sheets.letters
    const page = await open({ lang })
    await page.play(({ more }) => more.letters())
    await page.shot(`11-the-letters-${lang}`)
    const woven = () => page.run(`[...document.querySelectorAll('.m-woven')].map(e => e.dataset.letter).join('')`)
    assert.equal(await woven(), 'ادرقلهوى')
    await page.type('نورة') // the name of the chosen person is selected, so nobody has to delete it
    assert.equal(await woven(), 'رنوة')
    await page.click(page.control(l.save))
    const band = await page.file(), size = new DataView(band.data.buffer, band.data.byteOffset + 16, 8)
    assert.deepEqual([band.name, size.getUint32(0), size.getUint32(4)], ['نورة.png', 2400, 300])

    // The link to this band opens it for a friend, over the list that is there, and goes away with the window
    await page.run(`addEventListener('copy', event => { copied = event.clipboardData.getData('text/plain') })`)
    await page.click(page.control(l.link))
    const link = await page.run('copied')
    assert.match(link, new RegExp(`/\\?lang=${lang}#letters=%D9%86%D9%88%D8%B1%D8%A9$`))
    await page.shot(`letters-copied-${lang}`)
    await page.click(page.control(l.poster('A3')))
    const poster = await page.file(), pdf = new TextDecoder('latin1').decode(poster.data)
    assert.equal(poster.name, `${FILE_NAMES[lang].poster}.pdf`)
    const sheets = pdf.match(/MediaBox ?\[[^\]]*\]/g).map(box => box.match(/[\d.]+/g).slice(2).map(n => Math.round(n / 72 * 25.4)))
    assert.deepEqual(sheets, [[297, 420]])
    await page.key('Escape')
    const left = await page.play(({ store }) => [store.view.sheet ?? '', document.querySelectorAll('dialog').length, location.hash])
    assert.deepEqual(left, ['', 0, ''])

    await page.play(({ store, more }) => {
      const { people } = store.doc, some = n => Array.from({ length: n }, (_, i) => ({ ...people[i % 30], id: `p${i + 1}` }))
      store.change({ people: some(64) })
      more.letters()
    })
    assert.ok(await page.run(page.control(l.poster('A2')) + ' instanceof HTMLElement'))
    await page.play(({ store }) => store.change({ people: store.doc.people.slice(0, 2) }))
    assert.ok(!(await page.run(`!!${at('letters-poster')}`)), 'two people are no team')

    const friend = await open({ lang, at: link.slice(link.indexOf('?')), w: 390, h: 844, mobile: true })
    await friend.until(`document.querySelector('.m-letters')`)
    assert.equal(await friend.run(`${at('letters-name')}.value`), 'نورة')
    await friend.shot(`30-phone-letters-${lang}`)
    await friend.run(`document.querySelector('.m-team').scrollIntoView()`)
    await friend.shot(`30-phone-letters-end-${lang}`)
    const [wide, room] = await friend.run(`(e => [e.scrollWidth, e.clientWidth])(document.querySelector('dialog'))`)
    assert.ok(wide <= room, 'nothing sticks out')
    await friend.click(friend.control(T.sheets.privacy.close))
    assert.deepEqual(await friend.play(({ store }) => [store.doc.people.length, location.hash, location.search]), [30, '', `?lang=${lang}`])
    await friend.run(`location.hash = '#letters'`) // also while the page is open
    await friend.until(`document.querySelector('.m-letters')`)
    assert.equal(await friend.run(`${at('letters-name')}.value`), 'هدى الوراق')
    await friend.run(`location.hash = '#letters=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E%E2%80%AE'`)
    await friend.until(`${at('letters-name')}.value.startsWith('<')`)
    assert.equal(await friend.run(`${at('letters-name')}.value`), '<img src=x onerror=alert(1)>')
    assert.equal(await friend.run(`document.querySelectorAll('.m-letters img').length`), 0)
    await friend.close()
  }
})

// What is switched off is not there, whoever asks for it
await onStage(async ({ open }) => {
  const page = await open({ at: '#letters' })
  await page.play(desk)
  assert.deepEqual(await page.play(({ store, more, h }) => {
    more.letters()
    more.calendar()
    const place = h('div')
    more.certificateSlip(place)
    more.signaturePicture(place)
    return [document.querySelectorAll('dialog').length, store.view.sheet ?? '', place.childNodes.length]
  }), [0, '', 0])
}, { without: ['certificate', 'letters', 'signaturePicture', 'calendar'] })
