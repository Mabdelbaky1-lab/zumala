// The small pictures in the sheet "Ready to hand out": the real pieces of two people, a page, folders and a file.
import { nameOf, type Entry, type Person } from '../../lib/index.ts'
import { h, paint, sign } from '../dom.ts'
import type { Bench } from './bench.ts'
import { svg } from './over.ts'
import { piecesOf } from './pieces.ts'

const LINE = { fill: '#fff', stroke: '#9bb5a8', 'stroke-width': 1.5 }

/** people: the chosen one and those who follow. */
export function artOf(bench: Bench, entry: Entry, people: Person[]): HTMLElement {
  const { store, tiles } = bench, { office, settings } = store.doc, { lang } = store.view
  const depends = [...people, office, settings, lang, store.pictures.get(office.logo ?? '')]
  const draw = (piece: 'front' | 'greeting' | 'certificate', width: number, n: number): HTMLElement =>
    h('span', { class: `d-fan d-fan-${piece}` }, ...people.slice(0, n).flatMap(person => {
      const page = piecesOf(bench, person)[piece]?.page
      return page ? [paint(page, store.pictures, width, '')] : []
    }))
  return tiles.place(`art-${entry}`, depends, () => {
    switch (entry) {
      case 'cards': return draw('front', 64, 2)
      case 'greetings': return draw('greeting', 80, 3)
      case 'certificates': return draw('certificate', 98, 2)
      case 'folders': return folders(people.map(person => nameOf(person, lang)), lang)
      case 'project': return file()
      default: return page(settings.colour)
    }
  })
}

/** The staff page: a field to search, a name that is found, and the others. */
function page(colour: string): SVGSVGElement {
  const line = (y: number, i: number): string => `M12 ${y}h${32 + ((i * 7) % 12)}M${68 + ((i * 5) % 8)} ${y}h${32 - ((i * 5) % 8)}`
  const lines = [71, 85, 99, 113, 127].map(line).join('')
  return svg('svg', { viewBox: '0 0 112 138', width: 104, height: 128 },
    svg('rect', { x: 0.75, y: 0.75, width: 110.5, height: 136.5, rx: 4, ...LINE }),
    svg('rect', { x: 1.5, y: 1.5, width: 109, height: 20, fill: colour }),
    svg('rect', { x: 12, y: 31, width: 88, height: 11, rx: 2, fill: 'none', stroke: '#6b9280', 'stroke-width': 1.5 }),
    svg('path', { d: 'M17 36.5h26', stroke: '#6b9280', 'stroke-width': 2 }),
    svg('rect', { x: 8, y: 48.5, width: 96, height: 13, fill: '#ffe94a' }),
    svg('path', { d: 'M12 55h38M72 55h28', stroke: '#12312a', 'stroke-width': 2.4 }),
    svg('path', { d: lines, stroke: '#9bb5a8', 'stroke-width': 2.4 }))
}

function folders(names: string[], lang: 'ar' | 'en'): SVGSVGElement {
  const folder = (name: string, y: number): SVGElement => {
    const text = svg('text', {
      x: lang === 'ar' ? 86 : 9, y: 21, direction: lang === 'ar' ? 'rtl' : 'ltr', 'font-size': 9.5, 'font-weight': 600, fill: '#12312a',
    })
    text.textContent = name.length > 18 ? `${name.slice(0, 17)}…` : name
    return svg('g', { transform: `translate(3 ${y})` },
      svg('path', { d: 'M0 6a3 3 0 0 1 3-3h26l7 7h56a3 3 0 0 1 3 3v45a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3z', ...LINE }), text)
  }
  const shown = names.slice(0, 3).reverse()
  return svg('svg', { viewBox: '0 0 104 108', width: 104, height: 108 }, ...shown.map((name, i) => folder(name, i * 23)))
}

/** The file for next time carries our sign. */
function file(): HTMLElement {
  return h('span', { class: 'd-file' },
    svg('svg', { viewBox: '0 0 112 138', width: 92, height: 113 },
      svg('path', { d: 'M5 1h72l30 30v102a4 4 0 0 1-4 4H5a4 4 0 0 1-4-4V5a4 4 0 0 1 4-4z', ...LINE }),
      svg('path', { d: 'M77 1v26a4 4 0 0 0 4 4h26', ...LINE, fill: '#e3f3e9' })),
    sign())
}
