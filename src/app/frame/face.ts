// The small photo of a person, in a row, in the form and among the photos.
import type { Loaded, Person, Pictures } from '../../lib/index.ts'
import { h } from '../dom.ts'

const addresses = new WeakMap<Loaded, string>()
function addressOf(photo: Loaded): string {
  const address = addresses.get(photo) ?? URL.createObjectURL(photo.file)
  addresses.set(photo, address)
  return address
}

/**
 * The photo, or an empty frame. The browser unpacks it when it comes into sight, so 200 photos do not hold up the list.
 * It shows about the same part as the card: a little above the middle, or where somebody has put the face.
 */
export function face({ photo = '' }: Person, pictures: Pictures): HTMLElement {
  const loaded = pictures.get(photo)
  if (!loaded) return h('span', { class: 'f-face f-none' })
  const { middle = { x: 0.5, y: 0.2 }, zoom = 1 } = loaded, at = `${middle.x * 100}% ${middle.y * 100}%`
  const style = `object-position: ${at}; transform-origin: ${at}; transform: scale(${zoom})`
  return h('span', { class: 'f-face' }, h('img', { src: addressOf(loaded), alt: '', decoding: 'async', draggable: 'false', style }))
}
