// Sample portraits: flat, calm and without facial features. Nobody is meant, and nobody can be mistaken for a photo of a real person.
export type Portrait = {
  kind: 'hijab' | 'ghutra' | 'short' | 'curls' | 'long' | 'bun' | 'bald'
  skin: 1 | 2 | 3 | 4 | 5
  wear: string
  cloth?: string
  hair?: string
  beard?: 1 | 2
  stache?: boolean
  glasses?: boolean
  red?: boolean
  shirt?: string
  tie?: string
}
const SKIN = [
  ['#f2cfb0', '#e0b08a'], ['#e6bc93', '#cf9c70'], ['#cf9c70', '#b67f54'], ['#a87148', '#8c5933'], ['#7b4c30', '#613a23'],
] as const
const shade = (hex: string, k: number) =>
  '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')

// The outlines on a sheet of 120 by 150. The light comes from the left, so most have a second one: the side in the shade.
const FACE = 'M39 61C39 43 47 35 60 35S81 43 81 61C81 79 71 96 60 96S39 79 39 61Z'
const FACE_SIDE = 'M61 35C73 36 81 44 81 61C81 79 71 96 60 96C65 90 67 83 66 76C65.500 71 68 69 67 64C66 58 62 55 63 48C63.500 43 62.500 38 61 35Z'
const NECK = 'M49 82L71 82 71 110C71 124 49 124 49 110Z'
const STACHE = 'M50 80C52 76.500 57 76 60 77.500C63 76 68 76.500 70 80C67 81.500 63 81 60 80C57 81 53 81.500 50 80Z'
const BEARD = 'M39.200 64C40.500 71 42.500 76.500 46 78.500C50 80 53 77 60 77S70 80 74 78.500C77.500 76.500 79.500 71 80.800 64'
  + 'C80.800 82 71.500 97.500 60 97.500S39.200 82 39.200 64Z'
const HAIR = {
  short: 'M37.500 62C33 38 44 25 62 26C79 27 87 40 82.500 62C81 54 79 50 76 46.500C65 50 51 48 45 43.500C41 49 39 55 37.500 62Z',
  curls: 'M37.500 60C31 56 31 48 36 45C33 38 38 31 45 32C47 25 56 23 61 27C67 22 76 25 77 32C85 32 88 40 84 46C89 50 88 57 82.500 60'
    + 'C81.500 54 79 49 74 46C66 49 52 49 46 46C41 49 38.500 54 37.500 60Z',
  long: 'M38 64C36 45 42 33 60 33S84 45 82 64C80 53 76 47 69 43C62 49 49 52 42 52C40 55 39 59 38 64Z',
  bun: 'M37.500 63C34 42 43 28 60 28S86 42 82.500 63C81 52 74 44 60 44S39 52 37.500 63Z',
}
// Long hair also falls behind the neck, and covers the ears
const HAIR_BEHIND = 'M60 23C85 23 91 42 91 62C91 86 96 98 99 114C88 122 32 122 21 114C24 98 29 86 29 62C29 42 35 23 60 23Z'
const JACKET = 'M4 152C5 128 17 119 35 114L50 108.500 60 120 70 108.500 85 114C103 119 115 128 116 152Z'
const JACKET_SIDE = 'M70 108.500L85 114C103 119 115 128 116 152H78C82 138 78 122 70 108.500Z'
const COLLAR = 'M46 109L51 105.500 60 118 69 105.500 74 109 66 127 60 120.500 54 127Z'
const TIE = 'M57 121H63L62 126 65.500 152H54.500L58 126Z'
const THOBE = 'M4 152C5 129 17 120 35 115L49 110H71L85 115C103 120 115 129 116 152Z'
const THOBE_SIDE = 'M71 110L85 115C103 120 115 129 116 152H76C80 138 78 122 71 110Z'
const THOBE_COLLAR = 'M48 106L60 118 72 106 75 111 62.500 123V152H57.500V123L45 111Z'
const GHUTRA = 'M60 19C84 19 91 33 92 52C93 76 98 98 109 121C101 129 90 131 82 129C79 108 82 86 81 62C79 46 72 41 60 41'
  + 'S41 46 39 62C38 86 41 108 38 129C30 131 19 129 11 121C22 98 27 76 28 52C29 33 36 19 60 19Z'
const GHUTRA_SIDE = 'M81 62C82 86 79 108 82 129C90 131 101 129 109 121C98 98 93 76 92 52C91.500 42 89 34 85 28C86 40 82 50 81 62Z'
const ABAYA = 'M4 152C6 127 24 118 40 113H80C96 118 114 127 116 152Z'
const ABAYA_SIDE = 'M80 113C96 118 114 127 116 152H84C90 140 88 124 80 113Z'
const HIJAB = 'M60 21C85 21 94 40 93 62C92 82 96 97 105 111C97 127 80 135 60 135S23 127 15 111C24 97 28 82 27 62C26 40 35 21 60 21Z'
const HIJAB_SIDE = 'M60 21C85 21 94 40 93 62C92 82 96 97 105 111C97 127 80 135 60 135C76 125 82 108 80 92C78 78 86 74 84 58C82 40 73 27 60 21Z'
const HIJAB_FOLD = 'M37 68C40 86 50 97 66 99C80 101 92 104 105 111C98 124 86 131 72 134C76 122 66 113 54 107C42 100 36 86 37 68Z'
const FACE_IN_HIJAB = 'M41 63C41 48 48 41 60 41S79 48 79 63C79 79 71 94 60 94S41 79 41 63Z'
const FACE_IN_HIJAB_SIDE = 'M61 41C72 42 79 49 79 63C79 79 71 94 60 94C65 89 67 82 66 76C65.500 71 68 69 67 64C66 59 62 56 63 50C63.500 46 62.500 43 61 41Z'

const GLASSES = '<g fill="none" stroke="#20252d" stroke-width="1.700"><rect x="42" y="59" width="15" height="11.500" rx="5"/>'
  + '<rect x="63" y="59" width="15" height="11.500" rx="5"/><path d="M57 63.500C59 62.300 61 62.300 63 63.500"/></g>'
const CORD = '<g fill="none" stroke="#17181b" stroke-width="3.600" stroke-linecap="round">'
  + '<path d="M31 37C40 28.500 80 28.500 89 37"/><path d="M33 30.500C42 23 78 23 87 30.500"/></g>'
const CHECK = '<defs><pattern id="check" width="4.600" height="4.600" patternUnits="userSpaceOnUse" patternTransform="rotate(40)">'
  + '<path d="M0 1.200H4.600M0 3.500H4.600M1.200 0V4.600M3.500 0V4.600" stroke="#c23a33" stroke-width=".95" opacity=".8"/></pattern></defs>'

export function portrait(p: Portrait, ground = '#c9d8f0'): string {
  const { kind, wear, cloth = '#ffffff', hair = '#2a1e19', shirt = '#ffffff' } = p, [skin, dark] = SKIN[p.skin - 1]!
  const path = (d: string, fill: string, opacity = '') => `<path d="${d}" fill="${fill}"${opacity && ` opacity="${opacity}"`}/>`
  const sheet = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="600" viewBox="0 0 120 150">${CHECK}`
    + `<rect width="120" height="150" fill="${ground}"/>${body}</svg>`
  const glasses = p.glasses ? GLASSES : ''
  if (kind === 'hijab') {
    return sheet(path(ABAYA, wear) + path(ABAYA_SIDE, shade(wear, 0.82))
      + path(HIJAB, cloth) + path(HIJAB_SIDE, shade(cloth, 0.86))
      + path(FACE_IN_HIJAB, skin) + path(FACE_IN_HIJAB_SIDE, dark, '.62') + glasses
      + path(HIJAB_FOLD, shade(cloth, 0.93)))
  }
  const neck = path(NECK, dark)
  const ears = `<circle cx="38.500" cy="66" r="4.800" fill="${skin}"/><circle cx="81.500" cy="66" r="4.800" fill="${dark}"/>`
  const face = (kind === 'long' ? '' : ears) + path(FACE, skin) + path(FACE_SIDE, dark, '.62')
    + (p.beard ? path(BEARD, hair, p.beard === 1 ? '.55' : '') : '')
    + (p.stache || p.beard === 2 ? path(STACHE, hair) : '')
    + glasses
  if (kind === 'ghutra') {
    return sheet(neck + path(THOBE, '#fbfbf9') + path(THOBE_SIDE, '#e7e9ea') + path(THOBE_COLLAR, '#e7e9ea') + face
      + path(GHUTRA, '#fbfaf8') + (p.red ? path(GHUTRA, 'url(#check)') : '') + path(GHUTRA_SIDE, '#1c2430', '.09') + CORD)
  }
  const bun = kind === 'bun' ? `<circle cx="60" cy="20" r="12.500" fill="${hair}"/>` : ''
  const behind = kind === 'long' ? path(HAIR_BEHIND, hair) : ''
  const jacket = path(JACKET, wear) + path(JACKET_SIDE, shade(wear, 0.82))
  const collar = path(COLLAR, shirt) + (p.tie ? path(TIE, p.tie) : '')
  return sheet(bun + behind + neck + jacket + collar + face + (kind === 'bald' ? '' : path(HAIR[kind], hair)))
}
