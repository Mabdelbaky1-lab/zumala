// Opens what the office gives away: the folder of each colleague, the greetings for a chat, the pictures for the web, the
// phone book, and the one ZIP with everything. Every file has to be there, in the right size, and under a name that Windows and macOS accept.
//   node test/browser/folders.mjs
//   node test/browser/folders.mjs webkit      in the engine of Safari, on a Mac
import assert from 'node:assert/strict'
import { openZip } from '../../src/lib/zip.ts'
import { chrome } from '../../tools/chrome.mjs'
import { readPng } from '../../tools/pixels.mjs'
import { webkit } from '../../tools/webkit.mjs'

const STRANGER = { nameAr: '../../<script>hacked=1</script>', nameEn: 'CON', titleEn: '"><img src=x onerror=hacked=1>', email: 'a@b.example\r\nEND:VCARD', number: '=1+1' }
const ALWAYS = ['التهنئة - طولية.png', 'التهنئة - مربعة.png', 'التوقيع.htm', 'التوقيع.txt', 'الشهادة.png', 'بطاقة الموظف - الظهر.png', 'بطاقة الموظف - الوجه.png', 'جهة الاتصال.vcf']
const CARD = [1417, 2164, 23622], SIZES = { 'التهنئة - مربعة': [1080, 1080], 'التهنئة - طولية': [1080, 1920], 'بطاقة الموظف - الوجه': CARD, 'بطاقة الموظف - الظهر': CARD, 'الشهادة': [3579, 2551, 11811] } // width, height, dots per metre
const TAGS = ['!doctype', 'html', 'head', 'meta', 'title', 'body', 'table', 'tr', 'td', 'img', 'a', 'span', 'br']
const bytesOf = file => new Uint8Array(Buffer.from(file, 'base64'))

const browser = await (process.argv[2] === 'webkit' ? webkit() : chrome())
try {
  const office = await browser.page(new URL('../../dist/proof.html', import.meta.url).href)
  await office.run('proof.start()')

  for (const web of [true, false]) {
    const [folders, greetings, pictures, contacts] = (await office.run(`proof.folders(${web}, ${JSON.stringify(STRANGER)})`)).map(bytesOf)
    const zip = openZip(folders), people = Map.groupBy(zip.names, name => name.split('/')[0]), read = async name => Buffer.from(await zip.read(name))
    assert.deepEqual([...people.keys()], ['0102 Huda Al-Warraq هدى الوراق', '0999 Huda Al-Warraq هدى الوراق', '0109 Shafiq Mondal',
      '000123456789 Abdulrahman bin Abdulaziz Al-Mithal Mubarak-Harrington عبد الرحمن', '=1+1 CON .. .. script hacked=1 script'], 'by number and by name, in both languages')

    for (const [folder, files] of people) {
      const inside = files.map(name => name.slice(folder.length + 1)), html = (await read(`${folder}/التوقيع.htm`)).toString()
      const sources = [...html.matchAll(/<img src="([^"]+)"/g)].map(([, source]) => source)
      const own = inside.filter(name => !ALWAYS.includes(name))
      assert.deepEqual(inside.filter(name => ALWAYS.includes(name)).sort(), ALWAYS)
      assert.ok(sources.length >= 1, 'at least the logo')
      if (web) assert.ok(!own.length && sources.every(source => source.startsWith('https://www.example.com/mail/')))
      else assert.deepEqual(sources.toSorted(), own.toSorted(), 'the pictures of the signature lie beside it, and nothing else does')
      for (const [name, [w, h, perMetre]] of Object.entries(SIZES)) {
        const png = readPng(await read(`${folder}/${name}.png`))
        assert.deepEqual([png.w, png.h, png.perMetre], [w, h, perMetre], name)
      }
      const tags = new Set([...html.matchAll(/<\/?([^\s>]*)/g)].map(([, tag]) => tag.toLowerCase()))
      assert.ok([...tags].every(tag => TAGS.includes(tag)) && !/<[^>]* on\w+=/i.test(html), `typed text is never code: ${[...tags]}`)
      assert.match((await read(`${folder}/جهة الاتصال.vcf`)).toString(), /^BEGIN:VCARD\r\nVERSION:3\.0\r\nN:.*\r\nFN:.+\r\n[^]*END:VCARD\r\n$/)
    }
    assert.match((await read('0102 Huda Al-Warraq هدى الوراق/التوقيع.txt')).toString(), /^\uFEFF[^]*هدى الوراق[^]*\+966 00 123 4518/)

    assert.deepEqual(openZip(greetings).names.slice(0, 5), ['0102 Huda Al-Warraq هدى الوراق, رمضان - مربعة.png', '0102 Huda Al-Warraq هدى الوراق, رمضان - طولية.png',
      '0999 Huda Al-Warraq هدى الوراق, رمضان - مربعة.png', '0999 Huda Al-Warraq هدى الوراق, رمضان - طولية.png', '0109 Shafiq Mondal, رمضان - مربعة.png'])
    const names = openZip(pictures).names // also without an address: then the office learns which files to put there
    assert.ok(names.length === new Set(names).size && names.length >= 3 && names.every(name => /^(photo|logo)-[\da-f]{16}\.png$/.test(name)), names.join())
    if (web) for (const name of names) assert.ok((await Promise.all([...people.keys()].map(folder => read(`${folder}/التوقيع.htm`)))).some(html => html.includes(name)) || name.startsWith('photo-'), 'a picture that nobody asks for')
    const book = Buffer.from(contacts).toString()
    assert.equal(book.match(/^BEGIN:VCARD\r$/gm).length, 5, 'nobody is missing in the phone book')
    assert.equal(book.match(/^END:VCARD\r$/gm).length, 5)
    assert.ok(book.includes('FN:Shafiq Mondal\r\n'), 'without an Arabic name he is there with the English one')
    console.log(`${web ? 'With' : 'Without'} a public folder for pictures: ${people.size} folders with ${zip.names.length} files, all as they should be.`)
  }

  // ---- one ZIP with everything
  const ALL = ['page', 'cards', 'greetings', 'certificates', 'project'], { zip: file, sizes, steps, stopped } = await office.run('proof.everything(8)'), zip = openZip(bytesOf(file))
  assert.deepEqual([...new Set(zip.names.map(name => name.split('/')[0]))], ['1 لزملائك', '2 للمطبعة', '3 لواتساب', '4 للتسليم', '5 للمرة القادمة'], 'numbered in the order in which an office works through them')
  assert.equal(zip.names.length, 8 + 4, 'a picture for each person, and four files for everyone')
  assert.ok(zip.names.includes('1 لزملائك/صفحة الموظفين.html') && zip.names.includes('2 للمطبعة/بطاقات الموظفين.pdf') && zip.names.includes('4 للتسليم/الشهادات.pdf'), zip.names.join())
  assert.match(zip.names.find(name => name.startsWith('5 ')), /^5 للمرة القادمة\/غيمة للمظلات\.zumala$/)
  const real = Object.fromEntries(ALL.map(entry => [entry, 0]))
  for (const name of zip.names) real[ALL[Number(name[0]) - 1]] += (await zip.read(name)).length
  for (const entry of ALL) assert.ok(Math.abs(sizes[entry] / real[entry] - 1) < 0.15, `${entry}: said ${sizes[entry]}, is ${real[entry]}`)
  assert.ok(steps.every(({ share }, i) => share >= (steps[i - 1]?.share ?? 0)) && Math.abs(steps.at(-1).share - 1) < 1e-9, 'the bar only moves forward, and ends at the end')
  assert.deepEqual([...new Set(steps.map(({ what }) => what))], ['page', 'signature', 'card', 'greeting', 'certificate'].filter(what => steps.some(step => step.what === what)))
  assert.deepEqual(steps.filter(({ what }) => what === 'card').map(({ done, all }) => `${done} of ${all}`), Array.from({ length: 8 }, (_, i) => `${i + 1} of 8`))
  assert.equal(stopped, 'AbortError', 'Stop is heard between two people')
  const some = openZip(bytesOf((await office.run('proof.everything(8, [2, 5])')).zip))
  assert.deepEqual(some.names.filter(name => name.startsWith('3 ')).map(name => name.split('/')[1].slice(0, 4)), ['0103', '0106'], 'only the people who are new')
  assert.equal((Buffer.from(await some.read('2 للمطبعة/بطاقات الموظفين.pdf')).toString('latin1').match(/\/Type\/Page\//g)).length, 4, 'a front and a back for each of them')
  console.log(`Everything in one ZIP: ${zip.names.length} files in 5 folders, sizes foretold within ${Math.ceil(Math.max(...ALL.map(entry => Math.abs(sizes[entry] / real[entry] - 1))) * 100)} %, progress and stop work.`)

  assert.equal(await office.run('typeof hacked'), 'undefined')
  assert.deepEqual(office.log, [])
} finally { await browser.close() }
