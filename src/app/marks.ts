// What is drawn on the page and not written: the circle of red pencil around a mistake, the stroke of the yellow marker, the icons, and
// our sign. base.css gives them colour and size.

const SVG = 'http://www.w3.org/2000/svg'

/** One line on a square field. It is a sign for the eye only: the words beside it say the same. */
function drawn(kind: string, field: number, d: string): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg'), path = document.createElementNS(SVG, 'path')
  svg.setAttribute('class', kind)
  svg.setAttribute('viewBox', `0 0 ${field} ${field}`)
  svg.setAttribute('aria-hidden', 'true')
  path.setAttribute('d', d)
  svg.append(path)
  return svg
}

/** What a circle goes around. It decides how much larger the circle is, see .ring in base.css. */
export type Ringed = 'photo' | 'name' | 'phone' | 'mail' | 'part' | 'small' | 'other'

/**
 * Draws a circle around an element. It grows with the element, because nothing is measured here. An element that cuts its text would
 * also cut the circle: then take one around it.
 * whose: every circle looks a little different, and this text decides how. So the circle of one person stays the same in every drawing.
 */
export function circle(around: HTMLElement, what: Ringed = 'other', whose = around.textContent ?? ''): void {
  const svg = drawn(`ring ${what}`, 100, pencil([...whose].reduce((sum, letter) => (sum * 31 + letter.codePointAt(0)!) % 9973, 7)))
  svg.setAttribute('preserveAspectRatio', 'none')
  around.classList.add('ringed')
  around.append(svg)
}

/** Somebody who circles a word starts at the upper left, goes a little more than once around, and does not meet the start again. */
function pencil(seed: number): string {
  const STEPS = 26, TURNS = 1.13
  let last = seed * 7919 + 13
  const chance = (): number => (last = (last * 16807) % 2147483647) / 2147483647
  const start = -2.15 + chance() * 0.35
  const points = Array.from({ length: STEPS + 1 }, (_, i): [number, number] => {
    const way = i / STEPS, angle = start + way * TURNS * 2 * Math.PI, far = 48 * (0.93 + 0.1 * way + 0.018 * Math.sin(way * 8 + seed))
    return [50 + far * Math.cos(angle), 50 + far * Math.sin(angle) + (way - 0.5) * 5]
  })
  const at = (i: number): [number, number] => points[Math.min(Math.max(i, 0), STEPS)]!
  const curves = points.slice(1).map(([x, y], i) => { // a smooth line through all points
    const [fromX, fromY] = at(i), [beforeX, beforeY] = at(i - 1), [afterX, afterY] = at(i + 2)
    const bends = [fromX + (x - beforeX) / 6, fromY + (y - beforeY) / 6, x - (afterX - fromX) / 6, y - (afterY - fromY) / 6]
    return [...bends, x, y].map(n => n.toFixed(1)).join(' ')
  })
  return `M${at(0).map(n => n.toFixed(1)).join(' ')}C${curves.join(' ')}`
}

/** A stroke of the yellow marker behind an element: this one is chosen. */
export function marker(behind: HTMLElement): void {
  const stroke = document.createElement('i')
  stroke.className = 'marker'
  stroke.setAttribute('aria-hidden', 'true')
  behind.classList.add('marked')
  behind.prepend(stroke)
}

/** Own drawings on a field of 20 by 20, all with one line thickness. */
const ICONS = {
  back: 'M4 10h12.5M9 4.8 3.8 10 9 15.2',
  copy: 'M8.5 7h7a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5h-7a1.5 1.5 0 0 1-1.5-1.5v-7a1.5 1.5 0 0 1 1.5-1.5zM13 7V4.5A1.5 1.5 0 0 0 11.5 3h-7A1.5 1.5 0 0 0 3 4.5v7A1.5 1.5 0 0 0 4.5 13H7',
  day: 'M4.5 4h11a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5h-11a1.5 1.5 0 0 1-1.5-1.5v-10a1.5 1.5 0 0 1 1.5-1.5zM3 8h14M7 2.5v3M13 2.5v3',
  down: 'M6 8.2 10 12.2 14 8.2',
  edit: 'M3.8 16.2l.9-3.7 8.7-8.7a1.5 1.5 0 0 1 2.1 0l.7.7a1.5 1.5 0 0 1 0 2.1l-8.7 8.7zM11.8 5.4l2.8 2.8',
  file: 'M11.5 2.5H6A1.5 1.5 0 0 0 4.5 4v12A1.5 1.5 0 0 0 6 17.5h8a1.5 1.5 0 0 0 1.5-1.5V6.5zM11.5 2.5v4h4',
  find: 'M4 9a5 5 0 1 0 10 0a5 5 0 1 0-10 0zM12.8 12.8 17 17',
  get: 'M10 3v9.5M6 9l4 4 4-4M3.5 16.5h13',
  list: 'M3.5 5h13M3.5 10h13M3.5 15h13',
  lock: 'M6 9h8a1.5 1.5 0 0 1 1.5 1.5v5a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5v-5A1.5 1.5 0 0 1 6 9zM7 9V6.5a3 3 0 0 1 6 0V9',
  more: 'M3.6 10a.9.9 0 1 0 1.8 0a.9.9 0 1 0-1.8 0zM9.1 10a.9.9 0 1 0 1.8 0a.9.9 0 1 0-1.8 0zM14.6 10a.9.9 0 1 0 1.8 0a.9.9 0 1 0-1.8 0z',
  next: 'M8 4.5 13.5 10 8 15.5',
  paste: 'M7 4.5H5.5A1.5 1.5 0 0 0 4 6v10a1.5 1.5 0 0 0 1.5 1.5h9A1.5 1.5 0 0 0 16 16V6a1.5 1.5 0 0 0-1.5-1.5H13M8 2.5h4a1 1 0 0 1 1 1v1.8a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1zM7.2 10h5.6M7.2 13.2h3.8',
  photo: 'M4.5 3.5h11A1.5 1.5 0 0 1 17 5v10a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 15V5a1.5 1.5 0 0 1 1.5-1.5zM7.8 8.7a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0-4.4 0zM5.8 16.5c.5-2.6 2-4 4.2-4s3.7 1.4 4.2 4',
  plus: 'M10 4v12M4 10h12',
  prev: 'M12 4.5 6.5 10l5.5 5.5',
  see: 'M4 3.5h4a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1zM12.5 3.5H16a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-3.5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1zM12.5 11H16a1 1 0 0 1 1 1v3.5a1 1 0 0 1-1 1h-3.5a1 1 0 0 1-1-1V12a1 1 0 0 1 1-1zM3 16h6',
  tick: 'M4.5 10.8 8.3 14.5 15.5 6',
  x: 'M5 5l10 10M15 5 5 15',
}
export type IconName = keyof typeof ICONS

/** These point the way that people read, so in Arabic they turn around. */
const POINTS: IconName[] = ['back', 'next', 'prev']

export const icon = (name: IconName): SVGSVGElement => drawn(POINTS.includes(name) ? 'i turns' : 'i', 20, ICONS[name])

/** The sign of Zumala: the letter ز, drawn as the head and the shoulders of a colleague. It is a letter, so it never turns around. */
export function sign(): SVGSVGElement {
  const svg = drawn('sign', 30, 'M19.6 13.2C21.8 21.8 15.8 26.6 5.2 26.2'), head = document.createElementNS(SVG, 'circle')
  for (const [name, value] of [['cx', '18.2'], ['cy', '5'], ['r', '4']] as const) head.setAttribute(name, value)
  svg.prepend(head)
  return svg
}
