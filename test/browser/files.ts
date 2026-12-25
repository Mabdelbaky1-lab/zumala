// The photos and logos of test/files: draws them for make.mjs, and says what the library sees in a logo.
import { loadLogo } from '../../src/lib/browser.ts'
import { PLAIN } from '../../src/lib/canvas.ts'
import { here, person } from './office.ts'

/** The photo of somebody of the sample, so many pixels high at most. */
export function photoFile(id: string, highest: number): string {
  const { image, w, h } = here.pictures.get(person(id).photo!)!, scale = Math.min(1, highest / h)
  return fileOf(image, Math.round(w * scale), Math.round(h * scale), 'image/jpeg')
}

export const pictureFile = (svg: string, type: string): Promise<string> => new Promise(done => {
  const image = new Image()
  image.onload = () => done(fileOf(image, image.width, image.height, type))
  image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`
})

function fileOf(image: CanvasImageSource, w: number, h: number, type: string): string {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h })
  canvas.getContext('2d', PLAIN)!.drawImage(image, 0, 0, w, h)
  return canvas.toDataURL(type, 0.8).split(',')[1]!
}

/** The logo as an office would choose it: from a file. */
export async function logoSeen(file: string, type: string) {
  const {
    w, h, logo: { ground, pale, colours },
  } = await loadLogo(new Blob([Uint8Array.from(atob(file), letter => letter.charCodeAt(0))], { type }))
  return { ground, pale, colours, size: [w, h] }
}
