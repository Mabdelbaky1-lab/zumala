// The menu and the small windows: how to check the privacy, about the page, and removing everything.
import { fileName, save, saveProject } from '../../lib/index.ts'
import type { Frame, Others, Store, View } from '../contract.ts'
import { arrows, both, escape, h, icon, note, ROOMY, sheet, words, type Inside } from '../dom.ts'
import { forgetAll } from '../kept.ts'
import { CODE } from '../links.ts'
import { OPEN } from '../open.ts'

/** "Ghaima Shades.zumala": everything for next time in one file. */
export async function saveForNextTime(store: Store): Promise<void> {
  const { project, pictures } = store.toSave(), { officeAr, officeEn } = project.office
  const name = store.view.lang === 'ar' ? officeAr || officeEn : officeEn || officeAr
  save(await saveProject(project, pictures), fileName(name || words().listName, '.zumala'))
}

type MenuActs = { bring: Frame['bring']; close(): void }
export function menu(store: Store, others: Others, act: MenuActs, opener: HTMLElement): HTMLElement {
  const { menuItems } = words()
  const item = (key: keyof typeof menuItems, does: () => void): HTMLElement =>
    h('button', { role: 'menuitem', tabindex: -1, 'data-key': `menu-${key}`, onclick: () => { act.close(); does() } }, menuItems[key])
  const line = (): HTMLElement => h('hr', { role: 'separator' })
  const items: Inside[] = [
    item('paste', () => act.bring('paste')),
    store.doc.people.length > 0 && item('photos', () => act.bring('photos')),
    line(),
    item('load', () => act.bring('saved')),
    item('save', () => void saveForNextTime(store)),
    line(),
    OPEN.letters && item('letters', () => others.more().letters(opener)),
    item('about', () => store.show({ sheet: 'about' })),
    item('clear', () => store.show({ sheet: 'remove' })),
  ]
  const buttons = items.filter(one => one instanceof HTMLElement && one.matches('button')) as HTMLElement[]
  return h('div', {
    class: 'pop f-menu', role: 'menu', 'aria-label': words().menu,
    onkeydown: event => { if (event.key === 'Tab') act.close(); else arrows(event, buttons) },
  }, ...items)
}

/** Draws the windows that view.sheet asks for, and takes them out of the view when they close. */
export function mountWindows(store: Store): { draw(): void } {
  let open: { sheet: View['sheet']; lang: View['lang']; close(): void } | undefined

  function draw(): void {
    const { sheet: wanted, lang } = store.view
    if (open?.sheet === wanted && open?.lang === lang) return
    const old = open
    open = undefined // so that its end does not change the view
    old?.close()
    if (wanted === 'privacy' || wanted === 'about' || wanted === 'remove') show(wanted)
  }

  function show(which: 'privacy' | 'about' | 'remove'): void {
    const t = words(), content = { privacy, about, remove }[which]()
    const opener = document.querySelector<HTMLElement>(`#paper [data-key=${which === 'privacy' ? 'how' : 'menu'}]`)
    const mine = { sheet: which, lang: store.view.lang, close: () => {} }
    open = mine
    mine.close = sheet(content, t.sheets[which].h, opener, () => {
      if (open !== mine) return
      open = undefined
      store.show({ sheet: undefined })
    }).close
    if (which !== 'remove') stand(content, which === 'privacy' ? opener : null)
  }
  const close = (): void => open?.close()

  /** On a wide screen these two stand beside what has opened them, and the page stays bright behind them. */
  function stand(content: HTMLElement, beside: HTMLElement | null): void {
    content.parentElement!.classList.add('f-beside')
    if (!matchMedia(ROOMY).matches) return
    const top = beside ? beside.getBoundingClientRect().bottom + 12 : 58
    content.style.marginBlockStart = `${Math.max(16, Math.min(top, innerHeight - content.offsetHeight - 16))}px`
  }
  const x = (): HTMLElement =>
    h('button', { class: 'quiet f-x', 'aria-label': words().sheets.privacy.close, onclick: close }, icon('x'))

  function privacy(): HTMLElement {
    const { privacy: p } = words().sheets, roomy = matchMedia(ROOMY).matches, isMac = /Mac/.test(navigator.platform)
    const step = ([title, how, mac]: string[], i: number): HTMLElement =>
      h('li', {}, i === 1 && !roomy && h('p', { class: 'f-on-pc' }, p.pc), h('b', {}, title), h('span', {}, isMac ? mac ?? how : how))
    return h('div', { class: 'f-window' }, x(),
      h('h2', {}, p.h), h('ol', {}, ...[p.a, p.b, p.c].map(step)), h('p', { class: 'hint' }, p.kept))
  }
  function about(): HTMLElement {
    const { about: a } = words().sheets
    return h('div', { class: 'f-window f-about' }, x(),
      h('h2', {}, a.h, ' ', h('small', {}, a.version)),
      h('p', {}, a.p),
      h('p', {}, h('a', { href: CODE, target: '_blank', rel: 'noopener' }, a.code)),
      h('ul', {}, ...[a.sample, a.dates, a.fonts, a.tools, a.by].map(line => h('li', {}, line))))
  }
  function remove(): HTMLElement {
    const t = words(), { remove: r } = t.sheets
    return h('div', {}, h('h2', {}, r.h), h('p', {}, `${r.p} ${r.file}`),
      h('div', { class: 'actions' },
        h('button', { class: 'button main', autofocus: true, onclick: () => void saveForNextTime(store) }, r.saveFirst),
        h('button', {
          class: 'button',
          onclick: async () => {
            await forgetAll(store)
            store.show({ tab: 'all', place: 'list' })
            note(both(t => t.notes.allRemoved))
          },
        }, r.go),
        h('button', { class: 'link', onclick: close }, t.person.cancel)))
  }
  return { draw }
}

/** Opens the menu below its button, and says how it closes. */
type Menu = { toggle(button: HTMLElement): void; isOpen(): boolean; view(): Inside }
export function openMenu(store: Store, others: Others, bring: Frame['bring'], changed: () => void): Menu {
  let open: HTMLElement | undefined
  const close = (back = true): void => {
    if (!open) return
    open = undefined
    escape('menu', false)
    document.removeEventListener('pointerdown', outside)
    changed()
    if (back) document.querySelector<HTMLElement>('#paper [data-key=menu]')?.focus()
  }
  const outside = (event: Event): void => {
    const target = event.target as Element
    if (!open?.contains(target) && !target.closest('.f-more')) close(false)
  }
  return {
    isOpen: () => Boolean(open),
    view: () => open,
    toggle(button) {
      if (open) return close()
      open = menu(store, others, { bring, close }, button)
      escape('menu', close)
      document.addEventListener('pointerdown', outside)
      changed()
      open.querySelector<HTMLElement>('button')!.focus()
    },
  }
}
