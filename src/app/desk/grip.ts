// Taking hold of a part of a large piece: with a click, with a finger, or with the keyboard alone. The chosen part gets a frame, and can
// be pulled to another place or another size.
import {
  changeOf, changeParts, frameOf, moved, offers, panelFor, partAt, partName, resized,
  type Change, type Design, type Page, type Panel, type Person,
} from '../../lib/index.ts'
import type { Store } from '../contract.ts'
import { h, words } from '../dom.ts'
import { place } from './over.ts'

export type Piece = { design: Design; page: Page }
type Side = NonNullable<Store['view']['part']>['page']
/** The name of a page in view.part. */
export const sideOf = ({ part, kind }: Design): Side => (part ?? kind) as Side

/** The piece whose part is chosen, or that has this name. Nothing when this person does not have it. */
export function pieceOf(store: Store, person: Person, side = store.view.part?.page): Piece | undefined {
  return store.pages(person).find(({ design }) => sideOf(design) === side)
}
export const chosenPanel = (store: Store, person: Person): Panel | undefined => {
  const piece = pieceOf(store, person), { part } = store.view
  return piece && part && panelFor(piece.design, piece.page, part.id)
}

/** What a change of the chosen part does to the settings. */
export const withPart = (store: Store, { design }: Piece, id: string, change?: Change) =>
  changeParts(store.doc.settings, design, id, change)

const CORNERS = ['nw', 'ne', 'sw', 'se'] as const
/** A stop of the Tab key for every part, in the order from back to front, and the frame around the chosen one. */
export function grips(store: Store, piece: Piece, scale: number): HTMLElement[] {
  const { design, page } = piece, { part, lang } = store.view, t = words().slips.part
  return [...new Set(page.items.map(({ id }) => id))].flatMap(id => {
    const box = frameOf(page, id), can = offers(design, id)
    if (!box || !can.length) return []
    const isChosen = part?.id === id && part.page === sideOf(design)
    const corners = isChosen && can.includes('size') ? CORNERS : []
    const x = Math.max(box.x, 0), y = Math.max(box.y, 0)
    const seen = { x, y, w: Math.min(box.x + box.w, page.w) - x, h: Math.min(box.y + box.h, page.h) - y }
    return [h('button', {
      class: `d-grip${isChosen ? ' d-chosen' : ''}`, style: place(seen, scale), 'data-key': `grip-${sideOf(design)}-${id}`, 'data-part': id,
      'aria-label': t.change(partName(id, lang, true)), 'aria-pressed': isChosen,
    }, ...corners.map(corner => h('i', { class: `d-corner d-${corner}`, 'data-corner': corner })))]
  })
}

const NEAR = 24 // CSS pixels that a finger may miss
const STEPS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

/** Listens on the place where the large pieces stand. person: whose pieces these are now. */
export function listenForGrips(stage: HTMLElement, store: Store, person: () => Person | undefined): void {
  let pulled = false, pull: ((event: PointerEvent) => void) | undefined

  /** The piece under this event, with the point in the units of its page. */
  function under(event: MouseEvent): { piece: Piece; x: number; y: number; scale: number } | undefined {
    const over = (event.target as Element).closest<HTMLElement>('[data-side]'), one = person()
    const piece = over && one && pieceOf(store, one, over.dataset.side as Side)
    if (!piece) return undefined
    const { left, top, width } = over.getBoundingClientRect(), scale = width / piece.page.w
    return { piece, x: (event.clientX - left) / scale, y: (event.clientY - top) / scale, scale }
  }

  stage.addEventListener('click', event => {
    if (pulled) { pulled = false; return }
    const there = under(event)
    if (!there) return
    const { piece: { design, page }, x, y, scale } = there
    const byKey = event.detail === 0 && (event.target as Element).closest<HTMLElement>('[data-part]')?.dataset.part
    const id = byKey || partAt(page, x, y, NEAR / scale)?.id
    if (id && offers(design, id).length) store.show({ part: { page: sideOf(design), id } })
  })

  stage.addEventListener('pointerdown', event => {
    pulled = false
    const there = under(event), id = (event.target as Element).closest<HTMLElement>('.d-chosen')?.dataset.part
    if (!there || !id || event.button) return
    const { piece, scale } = there, { design, page } = piece, panel = panelFor(design, page, id)
    const { corner } = (event.target as HTMLElement).dataset
    if (!panel || !panel.offers.includes(corner ? 'size' : 'place')) return
    const before = changeOf(store.doc.settings, design, id), [fromX, fromY] = [event.clientX, event.clientY]
    stage.setPointerCapture(event.pointerId)
    pull = ({ clientX, clientY }) => {
      const dx = (clientX - fromX) / scale, dy = (clientY - fromY) / scale
      if (!pulled && Math.hypot(clientX - fromX, clientY - fromY) < 3) return // a hand is never quite still
      pulled = true
      const wide = panel.frame.w + (corner?.endsWith('e') ? dx : -dx)
      const change = corner
        ? resized(panel, before, (panel.size * Math.max(wide, 0)) / panel.frame.w)
        : moved(panel, page, before, dx, dy)
      store.change({ settings: withPart(store, piece, id, change) })
    }
  })
  stage.addEventListener('pointermove', event => pull?.(event))
  for (const end of ['pointerup', 'pointercancel'] as const) stage.addEventListener(end, () => { pull = undefined })

  stage.addEventListener('keydown', event => {
    const step = STEPS[event.key], one = person(), id = (event.target as Element).closest<HTMLElement>('.d-chosen')?.dataset.part
    const piece = one && pieceOf(store, one), panel = piece && id && panelFor(piece.design, piece.page, id)
    if (!step || !panel || !panel.offers.includes('place')) return
    event.preventDefault()
    const by = panel.key * (event.shiftKey ? 10 : 1), before = changeOf(store.doc.settings, piece.design, id)
    store.change({ settings: withPart(store, piece, id, moved(panel, piece.page, before, step[0] * by, step[1] * by)) })
  })
}
