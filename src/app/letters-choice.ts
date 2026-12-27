// "Letters: Usual, Handwritten, Kufi" for the large words of a greeting and of a certificate. Most offices never choose others, so the
// page fetches the fonts of these two only then, and before the first piece is measured with them.
import { loadFonts, type Letters } from '../lib/index.ts'
import { choice, words } from './dom.ts'

let last = 0 // the number of the last press: a font can take longer than somebody who has already chosen something else

export function lettersChoice(name: string, letters: Letters | undefined, act: (letters: Letters | undefined) => void): HTMLElement {
  const { letters: label, kinds } = words().slips.greeting
  return choice<Letters | 'usual'>(
    name, label, [['usual', kinds.usual], ['hand', kinds.hand], ['kufi', kinds.kufi]], letters ?? 'usual', async kind => {
      const mine = ++last, letters = kind === 'usual' ? undefined : kind
      if (letters) await loadFonts(letters).catch(() => {}) // without them the words still stand there, in a font of the computer
      if (mine === last) act(letters)
    })
}
