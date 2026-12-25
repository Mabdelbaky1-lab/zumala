// The desk: everything that is made for the chosen person.
import type { MountDesk } from '../contract.ts'
import { fill, h, words } from '../dom.ts'

export const mountDesk: MountDesk = (desk, store, others) => {
  const draw = (): void => {
    if (store.view.paper === 'bring') return others.frame().beside(desk)
    fill(desk, h('div', { class: 'd-empty' }, h('p', {}, words().empty.desk), h('div', {}, h('i'), h('i'), h('i'))))
  }
  store.on('view', draw)
  draw()
  return { handOut() {}, strip() {} }
}
