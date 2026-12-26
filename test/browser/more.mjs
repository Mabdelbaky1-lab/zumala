// Certificates, a picture in the signature, the place of a photo, the window with the letters and the calendar, in the real page and in
// both languages: with a real mouse and a real keyboard, and with the files that come out.
//   node test/browser/more.mjs
import assert from 'node:assert/strict'
import { TEXTS } from '../../src/app/texts.ts'
import { onStage } from './stage.mjs'

/**
 * A small desk, so that this test needs no other part: the piece in the middle, and beside it the place for a slip, always the same
 * one and drawn again after every change of the store.
 */
const desk = ({ store, more, h, fill, paint }) => {
  const slip = h('aside', { style: `width:${matchMedia('(min-width: 1280px)').matches ? '324px;overflow:hidden auto' : '100%'};flex:none;--focus:var(--ink);padding:18px 20px 22px;background:#fff;color:var(--ink)` })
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
  const direction = matchMedia('(min-width: 1280px)').matches ? 'row' : 'column' // on a phone the slip stands below the piece
  piece.style.zoom = Math.min(1, innerWidth / 700)
  const place = h('main', { class: 'desk', style: `display:flex;flex-direction:${direction};padding:64px 0 0` }, piece, slip)
  document.querySelector('#desk').replaceWith(place)
  for (const what of ['doc', 'view', 'pictures']) store.on(what, draw)
  draw()
}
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
  const { doc, view } = store, { page } = store.pages(doc.people.find(({ id }) => id === view.person)).find(({ design }) => design.kind === kind)
  const lines = {}
  for (const item of page.items) if (item.kind === 'text') lines[item.id] = item.lines.map(({ text }) => text.replace(/\u00a0/g, ' ')).join(' ')
  return lines
}, kind)
const settingsOf = (page, name) => page.play(({ store }, name) => store.doc.settings[name], name)

await onStage(async ({ open }) => {
  for (const lang of ['ar', 'en']) {
    const T = TEXTS[lang], c = T.slips.certificate, page = await open({ lang }), slip = name => page.control(name, 'document.querySelector("main")')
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
  }
})
