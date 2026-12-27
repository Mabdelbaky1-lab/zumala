// The helpers that every screen is made with, tried in the real page with a real mouse and a real keyboard. And the empty frame, in every
// width.
//   node test/browser/dom.mjs
import assert from 'node:assert/strict'
import { TEXTS } from '../../src/app/texts.ts'
import { readPng } from '../../tools/pixels.mjs'
import { onStage } from './stage.mjs'

const wait = ms => new Promise(done => setTimeout(done, ms))
/** A white place over the page, for whatever a test draws. */
const PLACE = `const place = document.createElement('section'); place.id = 'try'
  place.style = 'position:fixed;inset:0;z-index:5;background:#fff;padding:40px'; document.querySelector('#app').append(place)`
const at = find => `document.querySelector('#try ${find}')`
const focus = `(e => e.dataset.key ?? (e.id || e.tagName))(document.activeElement)`
/** Time passes when the test says so: pass(5000). */
const BY_HAND = `{ let now = 0, last = 0; const waiting = new Map()
  setTimeout = (act, ms = 0) => (waiting.set(++last, { act, at: now + ms }), last)
  clearTimeout = id => waiting.delete(id)
  pass = ms => {
    for (const end = now + ms; ;) {
      const [id, next] = [...waiting].filter(([, { at }]) => at <= end).sort(([, a], [, b]) => a.at - b.at)[0] ?? []
      if (!next) { now = end; return }
      waiting.delete(id)
      now = next.at
      next.act()
    }
  } }`

await onStage(async ({ open }) => {
  const page = await open(), play = page.play
  await page.run(PLACE)

  // ---- h(): words are always words
  assert.deepEqual(await play(({ h }) => {
    const evil = '<img src=x onerror=hacked=1>'
    const box = h(
      'p',
      { class: 'a', title: evil, hidden: false, lang: undefined, 'aria-expanded': false, 'aria-busy': true, 'data-key': 0 },
      evil,
      false,
      undefined,
      h('b', {}, 'Huda'),
    )
    return [
      box.title === evil && box.firstChild.data === evil,
      [...box.childNodes].map(e => e.nodeName).join(),
      box.getAttributeNames().join(),
      box.ariaExpanded,
      box.ariaBusy,
      h('button', { disabled: true }).outerHTML,
    ]
  }), [true, '#text,B', 'class,title,aria-expanded,aria-busy,data-key', 'false', 'true', '<button disabled=""></button>'])
  assert.deepEqual(await play(({ h }) => {
    const options = ['a', 'b', 'c'].map(value => h('option', { value }, value))
    return [
      h('input', { value: 'x' }),
      h('textarea', { value: '<b>y' }),
      h('select', { value: 'b' }, ...options),
      h('input', { value: 250, type: 'range', min: 200, max: 300 }),
      h('button', { value: 'z' }),
    ].map(e => e.value)
  }), ['x', '<b>y', 'b', '250', 'z'], 'a value works in every kind of control')

  // ---- fill(): whoever is writing is not disturbed
  await play(({ h, fill }) => {
    window.told = []
    window.draw = (round, value = '', { gone = false, way = 'div' } = {}) =>
      fill(
        document.querySelector('#try'),
        h('h2', {}, `Round ${round}`),
        h(
          way,
          { class: `row r${round}` },
          h('i', {}, 'before'),
          !gone && h('input', {
            'data-key': 'name',
            class: `c${round}`,
            value,
            title: round < 3 && 'old',
            ontext: text => window.told.push([round, text]),
          }),
          h('button', { 'data-key': 'go', onclick: () => window.told.push(`go ${round}`) }, `Go ${round}`),
        ),
      )
    window.draw(1, 'Huda')
  })
  const field = at('input')
  const look = `(i => [i.value, i.selectionStart, i.selectionEnd, i === document.activeElement, i.className, i.title])(${field})`
  await page.click(field)
  await page.key('End')
  await page.type(' Al')
  await page.key('ArrowLeft')
  await page.run(`window.kept = ${field}`)
  await page.run(`draw(2, 'Huda')`)
  assert.deepEqual(
    await page.run(look),
    ['Huda Al', 6, 6, true, 'c2', 'old'],
    'text, cursor and focus are still there, and everything else is new',
  )
  assert.ok(await page.run(`kept === ${field}`), 'it is the same field, so a letter that is only half typed is not lost either')
  await page.type('x')
  assert.equal(await page.run(`${field}.value`), 'Huda Axl')
  assert.deepEqual(await page.run('told'), [], 'nobody hears of every letter')
  await wait(500)
  assert.deepEqual(await page.run('told.splice(0)'), [[2, 'Huda Axl']], 'after a moment the store hears of it, from the newest drawing')
  await page.type('y')
  await page.run(`draw(3, 'Huda Al-Warraq')`)
  assert.deepEqual(
    await page.run(look),
    ['Huda Al-Warraq', 8, 8, true, 'c3', ''],
    'what the program writes anew counts more than what was typed, and an old attribute is gone',
  )
  await page.key('End')
  await page.type('!')
  await page.key('Tab')
  await wait(50) // much less than the moment that somebody who types is given
  assert.deepEqual(await page.run(`[told.splice(0), ${focus}]`), [[[3, 'Huda Al-Warraq!']], 'go'], 'whoever leaves the field does not wait')
  await wait(500)
  assert.deepEqual(await page.run('told'), [], 'and it is told once')

  await page.run('draw(4)')
  await page.key('Enter')
  assert.deepEqual(await page.run(`[told.splice(0), ${focus}]`), [['go 4'], 'go'], 'a button that stays does what the newest drawing says')
  await page.run(`draw(5, '', { way: 'section' })`)
  assert.deepEqual(
    await page.run(`[${focus}, document.querySelectorAll('#try div').length, document.querySelectorAll('#try section').length]`),
    ['go', 0, 1],
    'also when what stands around it is another element now',
  )
  await page.click(field)
  await page.type('abc')
  await page.key('ArrowLeft', { shift: true })
  // Chrome says "change" when it loses a field with typed text. Firefox and Safari say nothing, so here nobody hears of it.
  await page.run(`addEventListener('change', event => event.stopPropagation(), { capture: true, once: true }); draw(6, '', { way: 'div' })`)
  assert.deepEqual(await page.run(look), ['abc', 2, 3, true, 'c6', ''], 'and then text and selection move on into the new field')
  await wait(500)
  assert.deepEqual(
    await page.run('told.splice(0)'),
    [[5, 'abc']],
    'the store hears of it, although the field in which it was typed is gone',
  )
  await page.run(`draw(7, '', { gone: true })`)
  assert.deepEqual(
    await page.run(`[document.activeElement.textContent, document.activeElement.tabIndex]`),
    ['Round 7', -1],
    'the focus is never nowhere: the heading takes it',
  )

  // Half a letter, as somebody types it with a Chinese or a phone keyboard
  await page.run('draw(8)')
  await page.click(field)
  await page.tell('Input.imeSetComposition', { text: 'に', selectionStart: 1, selectionEnd: 1 })
  // Another browser may end the letter here, and only Chrome can be tried.
  await page.run(`${field}.setSelectionRange = () => told.push('touched')`)
  await page.run('draw(9)')
  assert.deepEqual(await page.run('told'), [])
  await page.tell('Input.imeSetComposition', { text: 'にほ', selectionStart: 2, selectionEnd: 2 })
  await page.tell('Input.insertText', { text: '日本' })
  assert.deepEqual(await page.run(look), ['日本', 2, 2, true, 'c9', ''])

  // What is scrolled around it stays where it is
  await play(({ h, fill }) => {
    window.list = round =>
      fill(
        document.querySelector('#try'),
        h('h2', {}, 'List'),
        h(
          'div',
          { class: 'rows', style: 'height:200px;overflow:auto' },
          ...Array.from(
            { length: 40 },
            (_, i) => h('button', { 'data-key': `row ${i}`, style: 'display:block;height:40px' }, `${round} ${i}`),
          ),
        ),
      )
    window.list('a')
  })
  await page.click(`[...document.querySelectorAll('#try button')][30]`)
  const before = await page.run(`${at('.rows')}.scrollTop`)
  await page.run(`list('b')`)
  assert.ok(before > 900)
  assert.deepEqual(
    await page.run(`(rows => [${at('.rows')}.scrollTop, document.activeElement.textContent, rows.length,
      rows.filter(row => row.textContent.startsWith('b')).length])([...document.querySelectorAll('#try button')])`),
    [before, 'b 30', 40, 40],
  )

  // Ticks, choices from a list, and nodes that are given again
  assert.deepEqual(await play(({ h, fill }) => {
    const place = document.querySelector('#try'), seen = []
    const draw = (checked, value) =>
      fill(
        place,
        h('h2', {}, 'x'),
        h('input', { type: 'checkbox', checked, 'data-key': 'tick' }),
        h('select', { value, 'data-key': 'select' }, ...['a', 'b'].map(value => h('option', { value }, value))),
      )
    for (const key of ['tick', 'select']) {
      draw(false, 'a')
      place.querySelector(`[data-key=${key}]`).focus()
      draw(true, 'b')
      const [tick, select] = place.querySelectorAll('input, select')
      seen.push([tick.checked, select.value, document.activeElement.dataset.key])
      tick.checked = false
      draw(true, 'b')
      seen.push(place.querySelector('input').checked)
    }
    const canvas = document.createElement('canvas'), frame = h('iframe', { srcdoc: '<p>x' })
    let loads = 0
    frame.onload = () => loads++
    return new Promise(done => setTimeout(() => {
      fill(place, h('h2', {}, '1'), canvas, frame, 'text')
      setTimeout(() => {
        const first = loads
        fill(place, h('h2', {}, '2'), canvas, h('p'), frame)
        setTimeout(() => done([...seen, loads - first, [...place.childNodes].map(e => e.nodeName).join(), place.contains(canvas)]), 200)
      }, 200)
    }))
  }), [[true, 'b', 'tick'], true, [true, 'b', 'select'], true, 0, 'H2,CANVAS,P,IFRAME', true],
  'what is drawn is what is ticked, and a frame that stays is not loaded again')

  assert.deepEqual(await play(({ h, fill }) => {
    const place = document.querySelector('#try')
    const button = h('button', {}, 'without a key')
    const row = h('p', {}, button)
    const canvas = () => h('canvas', { tabindex: 0, 'data-key': 'canvas' })
    const fresh = canvas()
    fill(place, h('h2', {}, '1'), row)
    button.focus()
    fill(place, h('h2', {}, '2'), row)
    const stays = document.activeElement === button
    fill(place, h('h2', { hidden: true }, 'nobody sees this one'), h('h2', {}, 'this one'))
    const heading = document.activeElement.textContent
    fill(place, canvas())
    place.firstChild.focus()
    fill(place, fresh)
    return [stays, heading, place.firstChild === fresh, document.activeElement === fresh]
  }), [true, 'this one', true, true], 'what stays keeps the focus, an unseen heading does not get it, and the newest picture is seen')
  assert.equal(await play(({ h, fill }) => {
    const place = h('div'), draw = way => fill(place, h(way, { style: 'height:2000px' }, h('button', { 'data-key': 'top' }, 'At the top')))
    fill(document.querySelector('#try'), h('div', { class: 'rows', style: 'height:200px;overflow:auto' }, place))
    draw('div')
    place.querySelector('button').focus()
    place.parentElement.scrollTop = 900
    draw('section')
    return place.parentElement.scrollTop
  }), 900, 'nobody is taken away from what they are reading')

  // ---- choice() and arrows(), in both directions
  for (const [lang, next] of [['en', 'ArrowRight'], ['ar', 'ArrowLeft']]) {
    await play(({ h, fill, choice, arrows, store }, lang) => {
      store.show({ lang })
      window.chosen = []
      const tabs = ['One', 'Two', 'Three'].map((name, i) =>
        h(
          'button',
          {
            id: name,
            role: 'tab',
            tabindex: i ? -1 : 0,
            onkeydown: event => window.chosen.push(arrows(event, tabs, true)?.id ?? event.key, event.defaultPrevented),
          },
          name,
        ))
      const draw = chosen =>
        fill(
          document.querySelector('#try'),
          choice('size', 'Size', [['s', 'Small'], ['l', 'Large']], chosen, value => { window.chosen.push(value); draw(value) }),
          ...tabs,
        )
      draw('s')
      tabs[0].focus()
    }, lang)
    for (const key of [next, next, next, 'End', 'Home', next === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft', 'ArrowDown']) await page.key(key)
    assert.deepEqual(
      await page.run('chosen.splice(0)'),
      [...['Two', 'Three', 'One', 'Three', 'One', 'Three'].flatMap(name => [name, true]), 'ArrowDown', false],
      `${lang}: these keys do not scroll the page as well`,
    )
    assert.deepEqual(
      await page.run(`[document.querySelector('#try fieldset legend').textContent, ${page.control('Small')}.checked]`),
      ['Size', true],
    )
    await page.click(page.control('Large'))
    await page.key('ArrowUp')
    assert.deepEqual(
      await page.run(`[chosen.splice(0), ${focus}, ${page.control('Small')}.checked]`),
      [['l', 's'], 'size-s', true],
      'the focus stays on the choice while it is drawn again',
    )
  }
  await play(({ store }) => store.show({ lang: 'en' }))

  // ---- isTyping()
  assert.deepEqual(await play(({ h, fill, isTyping }) => {
    const kinds = [
      ['input', {}], ['input', { type: 'search' }], ['textarea', {}], ['select', {}], ['input', { type: 'checkbox' }],
      ['input', { type: 'radio' }], ['input', { type: 'range' }], ['button', {}],
    ]
    return kinds.map(([tag, given]) => { const e = h(tag, given); fill(document.querySelector('#try'), e); e.focus(); return isTyping() })
  }), [true, true, true, true, false, false, false, false])

  // ---- words in the other direction
  assert.deepEqual(
    await play(({ ltr, other }) => [ltr('+966 00 123 4518'), other('هدى', 'ar'), other('Huda', 'en')].map(e => e.outerHTML)),
    ['<bdi dir="ltr">+966 00 123 4518</bdi>', '<bdi lang="ar" dir="rtl">هدى</bdi>', '<bdi lang="en" dir="ltr">Huda</bdi>'],
  )
  assert.deepEqual(await play(({ both }) => both(text => text.people(3))), { ar: '3 موظفين', en: '3 people' })

  // ---- paint(): sharp, and with a name
  assert.deepEqual(await play(({ h, paint, store }) => {
    const { page } = store.pages(store.doc.people[1])[1]
    const canvas = paint(page, store.pictures, 200, 'Staff card of Huda')
    const pen = canvas.getContext('2d')
    // A row like this one stretches what does not say how high it is.
    document.querySelector('#try').replaceChildren(h('div', { style: 'display:flex' }, canvas, h('p', { style: 'height:700px' })))
    const box = canvas.getBoundingClientRect(), colours = new Set(pen.getImageData(0, 0, canvas.width, canvas.height).data).size
    return [
      box.width,
      Math.abs(box.height - 200 * page.h / page.w) < 1,
      canvas.width,
      canvas.getAttribute('role'),
      canvas.getAttribute('aria-label'),
      colours > 50,
    ]
  }), [200, true, 300, 'img', 'Staff card of Huda', true])
  // With the edge that a print shop cuts away it is so much larger, and the card in it keeps its size
  assert.deepEqual(await play(({ paint, store }) => {
    const { page } = store.pages(store.doc.people[1])[1], { width, height } = paint(page, store.pictures, 540, '', 3).style
    return [width, height].map(length => Math.round(parseFloat(length)))
  }), [600, 916])

  // ---- circle(), marker() and icon()
  assert.deepEqual(await play(({ h, circle, marker, icon }) => {
    const place = document.querySelector('#try')
    const around = (text, ...more) => {
      const e = h('span', { style: 'display:inline-block;width:160px;height:30px;margin:40px' }, text)
      place.append(e)
      circle(e, ...more)
      return e
    }
    place.replaceChildren()
    const [huda, again, khalid, empty] = [
      around('Huda', 'phone'),
      around('Huda', 'phone'),
      around('Khalid', 'phone'),
      around('', 'photo', 'p7'),
    ]
    const path = e => e.querySelector('path').getAttribute('d')
    const [ring, line] = ['svg', 'path'].map(name => huda.querySelector(name).getBoundingClientRect())
    const inside = huda.getBoundingClientRect()
    const row = h('button', {}, 'Row')
    place.append(row)
    marker(row)
    return [
      path(huda) === path(again),
      path(huda) !== path(khalid),
      path(empty).length > 500,
      huda.textContent,
      ring.width > inside.width + 20,
      ring.height > inside.height + 8,
      ring.x < inside.x && ring.right > inside.right,
      line.width > ring.width * 0.9 && line.height > ring.height * 0.9,
      place.querySelectorAll('svg:not([aria-hidden=true]), i:not([aria-hidden=true])').length,
      row.firstChild.className,
      row.textContent,
      icon('next').classList.contains('turns'),
      icon('copy').classList.contains('turns'),
    ]
  }), [true, true, true, 'Huda', true, true, true, true, 0, 'marker', 'Row', true, false])
  assert.deepEqual(await play(({ icon, store }) => {
    const all = ['next', 'copy'].map(icon)
    const turned = lang => { store.show({ lang }); return all.map(e => new DOMMatrix(getComputedStyle(e).transform).a) }
    document.querySelector('#try').replaceChildren(...all)
    return [turned('ar'), turned('en')]
  }), [[-1, 1], [1, 1]], 'an arrow points the way that people read')
  console.log('Words stay words, and whoever is writing is not disturbed by a new drawing.')
})

// ---- What stands above the page for a while. Here the test moves the clock.
await onStage(async ({ open }) => {
  const page = await open({ first: BY_HAND }), play = page.play, pass = ms => page.run(`pass(${ms})`)
  await page.run(`${PLACE}; told = []`)
  const heard = `[...document.querySelectorAll('.heard')].map(e => e.textContent)`
  const message = `document.querySelector('.toast')?.innerText.replace(/\\s+/g, ' ') ?? null`
  const start = () => play(({ h, fill }) => {
    fill(document.querySelector('#try'), h('h2', {}, 'The page'), h('button', { 'data-key': 'here' }, 'Here'))
    document.querySelector('#try button').focus()
  })

  // say(): the same words twice are heard twice
  await page.run(`changes = 0
    new MutationObserver(all => { changes += all.filter(({ addedNodes }) => addedNodes.length).length })
      .observe(document.querySelector('.heard'), { childList: true })`)
  await play(({ say }) => { say('One'); say('Two') })
  assert.deepEqual(await page.run(`pass(99), ${heard}`), [''])
  assert.deepEqual(await page.run(`pass(1), ${heard}`), ['Two'], 'only the last one')
  await play(({ say }) => say('Two'))
  assert.deepEqual(await page.run(`[${heard}, pass(100), ${heard}]`), [[''], null, ['Two']])
  assert.equal(await page.run('new Promise(done => queueMicrotask(() => done(changes)))'), 2)

  // note(): 5 seconds, or 10 when there is something to decide
  const text = { ar: 'أزيل الاسم', en: 'The name is removed' }, button = { ar: 'تراجع', en: 'Undo' }
  const show = withButton =>
    play(
      ({ note }, text, label) => { window.message = note(text, label && { label, act: () => window.told.push('undo') }) },
      text,
      withButton && button,
    )
  await start()
  await show(false)
  assert.equal(await page.run(message), text.en, 'one language is seen')
  await pass(4999)
  assert.deepEqual(await page.run(`[${message}, ${heard}]`), [text.en, [text.en]])
  await play(({ store }) => store.show({ lang: 'ar' }))
  assert.equal(await page.run(message), text.ar, 'the language may change meanwhile')
  await play(({ store }) => store.show({ lang: 'en' }))
  await pass(1)
  assert.equal(await page.run(message), null)

  await show(true)
  await pass(9999)
  assert.equal(await page.run(message), `${text.en} ${button.en}`)
  await page.hover(page.control(button.en))
  await pass(60_000)
  assert.equal(await page.run(message), `${text.en} ${button.en}`, 'it does not go from under the pointer')
  await page.hover(page.control('Here'))
  await pass(1000)
  assert.equal(await page.run(message), null)

  await show(true)
  await page.run(`${page.control(button.en)}.focus()`)
  await pass(60_000)
  await page.key('Enter')
  assert.deepEqual(
    await page.run(`[told.splice(0), ${message}, ${focus}]`),
    [['undo'], null, 'here'],
    'the button acts, the message goes, and the focus is where it was before',
  )

  await show(true)
  await show(false)
  assert.deepEqual(await page.run(`[document.querySelectorAll('.toast').length, ${message}]`), [1, text.en], 'one at a time')
  await page.run('message.close(), pass(20000)')
  assert.equal(await page.run(message), null)

  // sheet(): the page behind it cannot be reached
  const lay = () => play(({ h, fill, sheet }) => {
    window.lay = () => {
      window.sheet = sheet(
        h('section', {}, h('h2', {}, 'A sheet'), h('p', {}, 'A few words to select'), h('button', { 'data-key': 'inside' }, 'Inside')),
        'A sheet',
        undefined,
        () => window.told.push('closed'),
      )
    }
    fill(document.querySelector('#try'), h('h2', {}, 'The page'), h('button', { 'data-key': 'opener', onclick: window.lay }, 'Open'))
  })
  const state = `[told.splice(0), document.querySelectorAll('dialog').length, document.documentElement.className, ${focus}]`
  const opened = [[], 1, 'covered', 'H2']
  const closed = [['closed'], 0, '', 'opener']
  await lay()
  for (const leave of [
    () => page.key('Escape'),
    () => page.run('sheet.close()'),
    () => page.run(`document.querySelector('dialog').dispatchEvent(new Event('cancel', { cancelable: true }))`), // the way back on a phone
    () => page.run(`document.querySelector('dialog').close()
      new Promise(done => document.querySelector('dialog')?.addEventListener('close', () => done()))`),
    async () => {
      for (const type of ['mousePressed', 'mouseReleased'])
        await page.tell('Input.dispatchMouseEvent', { type, x: 5, y: 5, button: 'left', clickCount: 1 })
    },
  ]) {
    await page.click(page.control('Open'))
    assert.deepEqual(await page.run(state), opened, String(leave))
    await leave()
    assert.deepEqual(await page.run(state), closed, String(leave))
  }
  await page.click(page.control('Open'))
  await page.click(`document.querySelector('dialog p')`)
  await page.drag(`document.querySelector('dialog p')`, -600, -300)
  assert.deepEqual(
    (await page.run(state)).slice(0, 3),
    opened.slice(0, 3),
    'a press inside does not close it, and neither does a pointer that was pulled out of it',
  )
  await assert.rejects(page.click(at('button')), /Something else lies there/)
  const stops = []
  for (let i = 0; i < 3; i++) { await page.key('Tab'); stops.push(await page.run(focus)) }
  assert.ok(
    stops.includes('inside') && stops.every(stop => ['inside', 'BODY', 'DIALOG'].includes(stop)),
    `the Tab key stays in the sheet: ${stops}`,
  )
  await lay() // the page behind it is drawn again
  await page.key('Escape')
  assert.deepEqual(await page.run(state), closed, 'the focus finds the opener again')
  await play(({ h, sheet }) => {
    sheet(h('section', {}, h('h2', {}, 'A sheet'), h('input', { autofocus: true, 'data-key': 'first' })), 'A sheet')
  })
  assert.equal(await page.run(focus), 'first')
  await page.key('Escape')

  // A message and the voice inside a sheet
  await page.run(`document.querySelector('.heard').textContent = ''`)
  await page.click(page.control('Open'))
  await show(false)
  await pass(100)
  assert.deepEqual(
    await page.run(`[!!document.querySelector('dialog .toast'), ${heard}]`),
    [true, ['', text.en]],
    'what lies behind a sheet can be neither pressed nor heard',
  )
  await page.key('Escape')
  assert.deepEqual(
    await page.run(`[!!document.querySelector('dialog, #app .toast'), ${message}]`),
    [true, text.en],
    'it does not go with the sheet',
  )
  await pass(5000)
  assert.equal(await page.run(message), null)

  // escape(): one thing at a time, the last one first
  await page.run('told.length = 0')
  await page.click(page.control('Open'))
  await play(({ escape }) => {
    for (const round of [1, 2]) for (const what of ['menu', 'help']) escape(what, () => window.told.push(`${what} ${round}`))
    escape('gone', () => window.told.push('gone'))
    escape('gone', false)
  })
  await page.run(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', isComposing: true, bubbles: true }))`)
  assert.deepEqual(await page.run('told'), [], 'while a word is composed, the key belongs to the keyboard')
  const order = []
  for (let i = 0; i < 4; i++) { await page.key('Escape'); order.push(...await page.run('told.splice(0)')) }
  assert.deepEqual(order, ['help 2', 'menu 2', 'closed'])
  await play(({ escape }) => { escape('menu', () => window.told.push('menu')); window.lay() })
  await page.key('Escape')
  assert.deepEqual(await page.run('told.splice(0)'), ['closed'], 'what lies behind a sheet waits')
  await page.key('Escape')
  assert.deepEqual(await page.run('told.splice(0)'), ['menu'])

  await play(({ h, sheet }) => {
    const opener = h('button', {}, 'Without a key')
    document.querySelector('#try').append(opener)
    sheet(h('section', {}, h('h2', {}, 'A sheet')), 'A sheet', opener)
    opener.remove()
  })
  await page.key('Escape')
  assert.ok(await page.run(`document.activeElement.matches('h1, h2, h3')`), 'the opener is gone, so a heading takes the focus')
  console.log('Messages, sheets and the Escape key work with mouse, keyboard and screen reader.')
})

// ---- The empty page: paper and desk, in every width. Arabic is the mirror image, so everything is measured from the side where people
// begin to read.
await onStage(async ({ open }) => {
  const halves = `['#paper', '#desk'].map(find => {
    const { left, right, width, height } = document.querySelector(find).getBoundingClientRect()
    return width && [document.dir === 'rtl' ? innerWidth - right : left, width, height].map(Math.round)
  })`
  const rows = find => `(e => Math.round(e.offsetHeight / parseFloat(getComputedStyle(e).lineHeight)))(document.querySelector('${find}'))`
  for (const [w, h, mobile] of [
    [1920, 1080], [1440, 900], [1366, 768], [1280, 720], [1279, 800], [1024, 768], [768, 1024], [390, 844, true], [320, 568, true],
  ]) {
    const roomy = w >= 1280, seen = {}
    for (const lang of ['en', 'ar']) {
      const page = await open({ lang, w, h, mobile, scale: 1 }), where = `${w} × ${h} ${lang}`
      assert.deepEqual(await page.run('[document.documentElement.lang, document.dir]'), [lang, TEXTS[lang].dir])
      assert.deepEqual(
        [await page.fonts('h1, h2'), await page.fonts()],
        [['Alyamama'], ['Alyamama', 'Readex Pro']],
        `${where}: the real letters`,
      )
      if (w >= 700 && !roomy) assert.equal(await page.run(rows('h1')), 2, `${where}: the first sentence stands in two lines`)
      seen[lang] = []
      for (const view of [{}, { tab: 'card' }, { paper: 'bring' }, { tab: 'all' }]) {
        await page.run(`zumala.store.show(${JSON.stringify(view)})`)
        seen[lang].push(await page.run(halves))
        assert.equal(await page.run('document.documentElement.scrollWidth'), w, `${where}: nothing sticks out at the side`)
        if (roomy)
          assert.equal(await page.run('document.documentElement.scrollHeight'), h, `${where}: paper and desk scroll, the page does not`)
      }
      assert.deepEqual(
        await page.run(`['::before', '::after'].map(side => {
          const { left, right } = getComputedStyle(document.querySelector('#paper'), side)
          return (document.dir === 'rtl' ? [right, left] : [left, right]).indexOf('0px')
        })`),
        [0, 1],
        `${where}: holes at both sides of the paper`,
      )
      await page.close()
    }
    // Below 1280 px the page is as long as what stands on it, and Arabic lines are higher. There only the sides are compared.
    const sides = seen => seen.map(halves => halves.map(half => (roomy ? half : half && half.slice(0, 2))))
    assert.deepEqual(sides(seen.ar), sides(seen.en), `${w} × ${h}: Arabic is the mirror image`)
    const [list, narrow, wide, results] = seen.en, near = (a, b) => Math.abs(a - b) <= 1
    if (roomy)
      for (const [paper, desk] of seen.en)
        assert.ok(
          paper[0] === 0 && near(desk[0], paper[1]) && near(desk[0] + desk[1], w) && paper[2] === h && desk[2] === h,
          `${w} × ${h}: the paper lies at the start, the desk beside it, and nothing is left over: ${paper} / ${desk}`,
        )
    else assert.deepEqual(
      [list, results].map(halves => halves.map(half => half && half[1])),
      [[w, 0], [0, w]],
      `${w} × ${h}: one thing at a time`,
    )
    if (w === 1440) assert.deepEqual([list, narrow, wide].map(([paper]) => paper[1]), [639, 337, 1080], 'as wide as in the design')
  }

  // The first stop of the Tab key leads past the list, on a phone to the place where the results are. It closes nothing.
  const phone = await open({ w: 390, h: 844, mobile: true })
  const skipFrom = async view => {
    await phone.play(({ store }, view) => { store.show(view); document.querySelector('#skip').focus() }, view)
    await phone.key('Enter')
    return phone.run(`[document.activeElement.id, document.body.dataset.place, zumala.store.view.sheet ?? 'no sheet']`)
  }
  assert.deepEqual(await skipFrom({ place: 'list' }), ['desk', 'results', 'no sheet'])
  assert.deepEqual(await skipFrom({ sheet: 'handout' }), ['desk', 'download', 'handout'])

  /** The picture of a page on which everything has arrived: it looks the same twice. On a slow machine the last piece comes a moment later. */
  async function calm(page) {
    let last = await page.photo()
    for (let i = 0; i < 40; i++) {
      await page.run('new Promise(done => setTimeout(done, 150))')
      const next = await page.photo()
      if (next.equals(last)) return next
      last = next
    }
    throw new Error('this page never comes to rest')
  }
  // It is a light page, also on a computer that is set to dark
  const photos = []
  for (const dark of [false, true]) {
    const page = await open({ dark })
    // What the browser draws itself is light, too.
    await page.run(`document.querySelector('#paper').append(
      Object.assign(document.createElement('textarea'), { style: 'position:absolute;inset:200px 40px' }))`)
    assert.equal(await page.run(`matchMedia('(prefers-color-scheme: dark)').matches`), dark)
    photos.push(readPng(await calm(page)).pixels)
  }
  // Two windows sometimes differ in the edge of one letter. The shortest word in another colour is more than that.
  const [light, dark] = photos, others = light.reduce((count, value, i) => count + (value !== dark[i]), 0)
  assert.ok(light.length === dark.length && others < 100, `a page as light as paper: ${others} values are others`)
  console.log('Paper and desk stand where they belong in every width, in Arabic as the mirror image.')
})
