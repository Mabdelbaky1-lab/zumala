// The paper: the name of the page, its promise, and the list.
import type { MountFrame } from '../contract.ts'
import { fill, h, sign, words } from '../dom.ts'

export const mountFrame: MountFrame = (paper, store, others) => {
  const strip = h('div', { class: 'f-strip' })
  const draw = (): void => {
    const t = words()
    const language = h('button', {
      class: 'quiet', lang: t.otherLang, 'data-key': 'language', onclick: () => store.show({ lang: t.otherLang }),
    }, t.other)
    others.desk().strip(strip)
    fill(paper,
      h('header', { class: 'f-brand pad' }, sign(), h('strong', {}, t.name), h('span', { lang: t.otherLang }, t.otherName), language),
      h('div', { class: 'f-hello pad' }, h('h1', {}, t.h1), h('p', {}, t.trust)),
      strip,
      h('div', { class: 'f-head pad' }, h('h2', {}, t.listName)),
      h('div', { class: 'f-rows' }))
  }
  store.on('view', draw)
  draw()
  return { nextProblem() {}, openPerson() {}, bring() {}, beside: desk => fill(desk) }
}
