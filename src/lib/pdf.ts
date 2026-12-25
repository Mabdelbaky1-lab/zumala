// PDF files for the print shop: every page has an exact size in millimetres, a cut line and one sharp picture.
import { pixelsOf } from './png.ts'
import { join, squeeze } from './zip.ts'

type PdfPage = {
  w: number; h: number                 // mm, the finished card
  bleed: number                        // mm around it that are cut away
  picture: Uint8Array | RawPicture     // a PNG without transparency, or plain pixels
}
export type RawPicture = { w: number; h: number; rgb: Uint8Array }

const text = new TextEncoder()
const points = (mm: number): number => +((mm * 72) / 25.4).toFixed(4)

/** Takes one page at a time. Pages that show the same picture, like the backs of all cards, share it. */
export class PdfWriter {
  private parts: Blob[] = []
  private places: number[] = []        // where each object starts
  private size = 0
  private pages: number[] = []
  private pictures = new Map<PdfPage['picture'], number>()
  private readonly title: string

  constructor(title: string) {
    this.title = title
    this.write([text.encode('%PDF-1.4\n%'), Uint8Array.of(0xe2, 0xe3, 0xcf, 0xd3, 10)])
    this.places.push(0, 0) // 1 is the start of everything and 2 the list of pages. Both are written at the end.
  }

  async add({ w, h, bleed, picture }: PdfPage): Promise<void> {
    if (!this.pictures.has(picture)) this.pictures.set(picture, await this.addPicture(picture))
    const width = points(w + 2 * bleed), height = points(h + 2 * bleed), edge = points(bleed)
    const drawing = this.object('', text.encode(`q ${width} 0 0 ${height} 0 0 cm /P Do Q`))
    this.pages.push(this.object(
      `/Type/Page/Parent 2 0 R/MediaBox[0 0 ${width} ${height}]/BleedBox[0 0 ${width} ${height}]` +
      `/TrimBox[${edge} ${edge} ${+(width - edge).toFixed(4)} ${+(height - edge).toFixed(4)}]` +
      `/Resources<</XObject<</P ${this.pictures.get(picture)} 0 R>>>>/Contents ${drawing} 0 R`))
  }

  finish(): Blob {
    const about = this.object(`/Title<FEFF${utf16(this.title)}>`)
    this.object('/Type/Catalog/Pages 2 0 R', undefined, 1)
    this.object(`/Type/Pages/Count ${this.pages.length}/Kids[${this.pages.map(page => `${page} 0 R`).join(' ')}]`, undefined, 2)
    const list = this.size, count = this.places.length + 1
    const rows = this.places.map(place => String(place).padStart(10, '0') + ' 00000 n \n').join('')
    const end = `trailer\n<</Size ${count}/Root 1 0 R/Info ${about} 0 R>>\nstartxref\n${list}\n%%EOF\n`
    this.write([text.encode(`xref\n0 ${count}\n0000000000 65535 f \n${rows}${end}`)])
    return new Blob(this.parts, { type: 'application/pdf' })
  }

  /** A PNG and a PDF pack pictures in the same way, so the data of the PNG goes in untouched. */
  private async addPicture(picture: PdfPage['picture']): Promise<number> {
    const png = picture instanceof Uint8Array ? pixelsOf(picture) : undefined
    if (picture instanceof Uint8Array && !png) throw new Error('A print file needs a picture without transparency.')
    const { w, h } = png ?? (picture as RawPicture), packed = png?.packed ?? (await squeeze((picture as RawPicture).rgb, 'deflate'))
    const how = png ? `/DecodeParms<</Predictor 15/Colors 3/BitsPerComponent 8/Columns ${w}>>` : ''
    return this.object(
      `/Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/FlateDecode${how}`,
      packed)
  }

  /** Writes one object and returns its number. A new one takes the next free number, which is what push() returns. */
  private object(entries: string, stream?: Uint8Array, number = this.places.push(0)): number {
    this.places[number - 1] = this.size
    const head = `${number} 0 obj\n<<${entries}${stream ? `/Length ${stream.length}` : ''}>>`
    this.write(stream
      ? [text.encode(head + '\nstream\n'), stream, text.encode('\nendstream\nendobj\n')]
      : [text.encode(head + '\nendobj\n')])
    return number
  }

  private write(pieces: Uint8Array[]): void {
    const bytes = join(pieces)
    this.parts.push(new Blob([bytes as BlobPart]))
    this.size += bytes.length
  }
}

const utf16 = (value: string): string =>
  Array.from(value, sign => Array.from({ length: sign.length }, (_, i) => sign.charCodeAt(i).toString(16).padStart(4, '0')).join(''))
    .join('')
    .toUpperCase()
