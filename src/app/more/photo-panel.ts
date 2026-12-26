// The slip of a photo. Above: where the photo of this person lies in its frame. Below: the frame itself, the same for everybody.
import {
  changeCorners, changeOf, changeParts, cornersOf, designsOf, detailsFor, firstNameOf, forPerson, latinDigits, layout, ListError, moved,
  panelFor, partName, photoMoved, resized, TROUBLE,
  type Change, type Corners, type Design, type Item, type Loaded, type Page, type Panel, type Person,
} from '../../lib/index.ts'
import type { Store } from '../contract.ts'
import { choice, fill, h, icon, ltr, note, words } from '../dom.ts'
import { isShown, switchPart } from './switch-part.ts'

const PHOTO = 'photo'
const WAYS: Record<string, [x: number, y: number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
type Image = Extract<Item, { kind: 'image' }>
type Shown = { design: Design; page: Page; panel: Panel; item: Image; photo: Loaded }

/** Gives what draws the slip. What a hand is just pulling is remembered here, because the slip is drawn again at every step of it. */
export function photoPanel(store: Store): (place: HTMLElement, person: Person) => void {
  let pulled: { x: number; y: number } | undefined

  function placing(person: Person, { item, photo }: Shown): HTMLElement {
    const c = words().slips.crop, frame = frameFor(item)
    const shift = (dx: number, dy: number): void => { // in units of the page
      store.placePicture(person.photo!, { middle: photoMoved(photo, item, dx, dy) })
    }
    const step = (event: KeyboardEvent): void => {
      const way = WAYS[event.key], by = item.box.w * (event.shiftKey ? 0.1 : 0.01)
      if (!way) return
      event.preventDefault()
      shift(way[0] * by, way[1] * by)
    }
    return h('div', {
      class: 'm-crop', tabindex: 0, role: 'group', 'aria-label': c.move, 'data-key': 'crop-place', onkeydown: step,
      onpointerdown: event => {
        const crop = event.currentTarget as HTMLElement
        event.preventDefault()
        crop.focus({ preventScroll: true }) // what has the focus stays on the page when the slip is drawn again
        crop.setPointerCapture(event.pointerId)
        pulled = { x: event.clientX, y: event.clientY }
      },
      onpointermove: event => {
        if (!pulled) return
        const wide = (event.currentTarget as HTMLElement).clientWidth, by = item.box.w / (frame.w * wide / FIELD)
        const [dx, dy] = [event.clientX - pulled.x, event.clientY - pulled.y]
        pulled = { x: event.clientX, y: event.clientY }
        if (dx || dy) shift(dx * by, dy * by)
      },
      onpointerup: () => { pulled = undefined },
      onpointercancel: () => { pulled = undefined },
    }, pictureOf(photo, item))
  }

  return (place, person) => {
    const { doc: { people, settings }, view: { lang, part }, pictures } = store, t = words(), c = t.slips.crop, p = t.slips.part
    const { design, page } = store.pages(person).find(({ design }) => design.part === part?.page)!
    const photo = pictures.get(person.photo ?? ''), panel = panelFor(design, page, PHOTO), isGreeting = design.kind === 'greeting'
    const shown = photo && panel?.item.kind === 'image' ? { design, page, panel, item: panel.item, photo } : undefined
    const isOn = isShown(design, PHOTO)
    const show = (on: boolean): void => store.change({ settings: switchPart(settings, design, PHOTO, on) })
    fill(place, h('div', { class: 'm-slip' },
      h('p', { class: 'm-back' }, icon('back'), h('button', {
        class: 'link', 'data-key': 'crop-back', onclick: () => store.show({ part: undefined }),
      }, isGreeting ? p.backGreeting : p.back)),
      h('h2', {}, partName(PHOTO, lang)),
      h('div', { class: 'group' },
        h('h3', {}, c.only(firstNameOf(person, lang))),
        shown && placing(person, shown),
        shown && zoom(store, person, shown.photo),
        shown && h('p', { class: 'hint' }, `${c.head} ${c.move}`),
        !photo && h('p', { class: 'hint' }, t.photos.none),
        newPhoto(store, person, photo ? c.replace : c.add)),
      h('hr'),
      h('div', { class: 'group m-frame' },
        h('h3', {}, (isGreeting ? c.allGreetings : c.all)(people.length)),
        shown && numbers(store, person, shown),
        isOn && choice<Corners>('corners', c.corners, Object.entries(c.shapes) as [Corners, string][], cornersOf(design)!,
          corners => store.change({ settings: changeCorners(store.doc.settings, design, corners) })),
        h('button', { class: 'link', 'data-key': 'crop-hide', onclick: () => { show(!isOn); if (isOn) store.show({ part: undefined }) } },
          isOn ? (isGreeting ? c.hideAllGreetings : c.hideAll) : p.hidden(1)))))
  }
}

// ---- For this person

/** The whole photo lies behind its frame, on a square field. The numbers are parts of this field. */
const FIELD = 330, MOST = { w: 226, h: 284 }, SHARP = 3
function frameFor({ box }: Image): { x: number; y: number; w: number; h: number } {
  const k = Math.min(MOST.w / box.w, MOST.h / box.h), w = box.w * k, h = box.h * k
  return { x: (FIELD - w) / 2, y: (FIELD - h) / 2, w, h }
}

/** What the frame cuts off is dark. The oval says where a head belongs, so that all faces have the same size. */
function pictureOf({ image, w, h: high }: Loaded, item: Image): HTMLCanvasElement {
  const canvas = h('canvas', { width: FIELD * SHARP, height: FIELD * SHARP, 'aria-hidden': 'true' }), pen = canvas.getContext('2d')!
  const frame = frameFor(item), { crop } = item, k = frame.w / crop.w, corner = item.radius * frame.w / item.box.w
  const outline = (): void => pen.roundRect(frame.x, frame.y, frame.w, frame.h, corner)
  pen.scale(SHARP, SHARP)
  pen.fillStyle = '#dce6ec'
  pen.fillRect(0, 0, FIELD, FIELD)
  pen.drawImage(image, frame.x - crop.x * k, frame.y - crop.y * k, w * k, high * k)
  pen.save()
  pen.beginPath()
  pen.rect(0, 0, FIELD, FIELD)
  outline()
  pen.clip('evenodd')
  pen.fillStyle = '#0d2a229e'
  pen.fillRect(0, 0, FIELD, FIELD)
  pen.restore()
  pen.beginPath()
  outline()
  pen.lineWidth = 3
  pen.strokeStyle = '#fff'
  pen.stroke()
  const tall = frame.h * 0.303, wide = Math.min(tall * 0.77, frame.w * 0.42)
  pen.beginPath()
  pen.ellipse(FIELD / 2, frame.y + frame.h * 0.408, wide, wide / 0.77, 0, 0, 2 * Math.PI)
  pen.lineWidth = 5
  pen.stroke()
  pen.lineWidth = 2
  pen.strokeStyle = '#12312a'
  pen.setLineDash([7, 6])
  pen.stroke()
  return canvas
}

function zoom(store: Store, person: Person, { zoom = 1 }: Loaded): HTMLElement {
  const now = `${Math.round(zoom * 100)}%`
  return h('label', { class: 'field' }, h('span', { class: 'm-zoom' }, words().slips.crop.zoom, ltr(now)), h('input', {
    type: 'range', min: 100, max: 300, step: 5, value: Math.round(zoom * 100), 'aria-valuetext': now, 'data-key': 'crop-zoom',
    oninput: ({ target }) => store.placePicture(person.photo!, { zoom: Number((target as HTMLInputElement).value) / 100 }),
  }))
}

function newPhoto(store: Store, person: Person, label: string): HTMLElement {
  const file = h('input', {
    type: 'file', accept: 'image/*', hidden: true,
    onchange: async () => {
      const chosen = file.files?.[0]
      if (!chosen) return
      try {
        const photo = await store.putPicture(chosen, PHOTO)
        store.change({ people: store.doc.people.map(one => (one.id === person.id ? { ...one, photo } : one)) })
      } catch (error) {
        const { label, reason } = TROUBLE[error instanceof ListError ? error.trouble : PHOTO](chosen.name)
        note({ ar: `${label.ar} ${reason.ar}`, en: `${label.en} ${reason.en}` })
      }
    },
  })
  return h('p', {}, h('button', { class: 'link', 'data-key': 'crop-new', onclick: () => file.click() }, label), file)
}

// ---- For everybody

/** How wide the photo is and where it stands. One that runs over the edge of the paper stays there, so it has only a width. */
function numbers(store: Store, person: Person, { design, page, panel }: Shown): HTMLElement {
  const { settings, office, people } = store.doc, c = words().slips.crop, p = words().slips.part, now = changeOf(settings, design, PHOTO)
  const withChange = (change: Change) => changeParts(settings, design, PHOTO, change)
  /** The change, when it does anything and the photo still fits on the paper. A button that would do nothing is grey. */
  const useful = (change: Change): Change | undefined => {
    const next = designsOf(withChange(change), office, people).find(({ kind, part }) => kind === design.kind && part === design.part)!
    const { items } = layout(forPerson(next, person), detailsFor(person, next, office), store.job().kit)
    const { box } = items.findLast(({ id }) => id === PHOTO)!
    const old = panel.item.box, same = (['x', 'y', 'w', 'h'] as const).every(side => Math.abs(box[side] - old[side]) < 0.01)
    return !same && box.w <= page.w + 2 * page.bleed && box.h <= page.h + 2 * page.bleed ? change : undefined
  }
  const number = (key: string, label: string, value: number, step: number, to: (value: number) => Change): HTMLElement => {
    const shown = `${+value.toFixed(1)} ${p.units[panel.unit]}`, go = (change?: Change): void => {
      if (change) store.change({ settings: withChange(change) })
    }
    const button = (sign: 1 | -1, name: string, face: string): HTMLElement => {
      const change = useful(to(value + sign * step))
      return h('button', { 'aria-label': name, disabled: !change, 'data-key': `crop-${key}-${sign}`, onclick: () => go(change) }, face)
    }
    return h('div', { class: 'field' }, h('span', {}, label), h('span', { class: 'stepper' },
      button(-1, p.less(label), '−'),
      h('input', {
        'aria-label': label, inputmode: 'decimal', autocomplete: 'off', value: shown, 'data-key': `crop-${key}`,
        onchange: ({ target }) => {
          const field = target as HTMLInputElement, typed = parseFloat(latinDigits(field.value).replace(/[,\u060C\u066B]/, '.'))
          field.value = shown // what is no number, or no use, is gone again
          if (typed >= 0) go(useful(to(typed)))
        },
      }),
      button(1, p.more(label), '+')))
  }
  return h('div', { class: 'm-numbers' },
    number('width', c.width, panel.size, panel.sizeStep, size => resized(panel, now, Math.max(size, panel.sizeStep))),
    panel.free.top && number('top', p.fromTop, panel.top, panel.placeStep, top => moved(panel, page, now, 0, top - panel.top)),
    panel.free.side && number('side', p.fromLeft, panel.side, panel.placeStep, side => moved(panel, page, now, side - panel.side, 0)))
}
