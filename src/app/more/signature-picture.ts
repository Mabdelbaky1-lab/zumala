// "Picture: None, Logo, Photo" in the slip of the signature. Mail programs show a picture only when it is on the internet, so this place
// says what has to be done for it, and makes the files.
import {
  changeCorners, cornersOf, FILE_NAMES, fileName, isWebFolder, LONGEST_DETAIL, LOOKS, webPicturesZip, type Corners,
} from '../../lib/index.ts'
import type { Store } from '../contract.ts'
import { choice, fill, h, words } from '../dom.ts'
import { fileButton } from './make-file.ts'
import { isShown, switchPart } from './switch-part.ts'

const SECURE = 'https://' // no other kind of address may stand in a mail

type Chosen = 'none' | 'logo' | 'photo'
const LOOKS_OF_IT = LOOKS.signature.flatMap(({ pages }) => pages) // the choice stays when somebody changes the style

export function signaturePicture(place: HTMLElement, store: Store): void {
  const t = words(), s = t.slips.signature, design = store.designs().find(({ kind }) => kind === 'signature')!
  const chosen: Chosen = isShown(design, 'photo') ? 'photo' : isShown(design, 'logo') ? 'logo' : 'none'
  const choose = (next: Chosen): void => store.change({
    settings: LOOKS_OF_IT.reduce(
      (settings, look) => switchPart(switchPart(settings, look, 'logo', next === 'logo'), look, 'photo', next === 'photo'),
      store.doc.settings),
  })
  fill(place, h('div', { class: 'm-slip m-picture' },
    choice('signature-picture', s.picture, Object.entries(s.pictures) as [Chosen, string][], chosen, choose),
    ...(chosen === 'none' ? [h('p', { class: 'hint' }, s.noPictures)] : forTheWeb(store, chosen)),
    chosen === 'photo' && choice<Corners>(
      'signature-corners', t.slips.crop.corners, Object.entries(t.slips.crop.shapes) as [Corners, string][], cornersOf(design)!,
      corners => store.change({
        settings: LOOKS_OF_IT.reduce(
          (settings, look) => changeCorners(settings, { ...design, ...look }, corners),
          store.doc.settings),
      }))))
}

function forTheWeb(store: Store, chosen: 'logo' | 'photo'): (HTMLElement | false)[] {
  const { doc: { office, people }, view: { lang }, pictures } = store, t = words(), s = t.slips.signature
  const typed = office.pictureFolder ?? '', wrong = typed !== '' && !isWebFolder(typed)
  const isThere = chosen === 'logo' ? pictures.has(office.logo ?? '') : people.some(({ photo }) => pictures.has(photo ?? ''))
  return [
    !isThere && chosen === 'logo' && h('button', {
      class: 'link', 'data-key': 'signature-no-logo', onclick: () => store.show({ slip: 'look' }),
    }, t.slips.look.choose),
    h('p', { class: 'hint' }, s.folderWhy),
    h('label', { class: 'field' }, s.folder, h('input', {
      class: 'input', maxlength: LONGEST_DETAIL, inputmode: 'url', dir: 'ltr', placeholder: SECURE, autocomplete: 'off',
      spellcheck: 'false', value: typed,
      'data-key': 'signature-folder', 'aria-invalid': wrong, 'aria-describedby': 'm-folder',
      ontext: text => store.change({ office: { ...store.doc.office, pictureFolder: text.trim() || undefined } }),
    })),
    (wrong || !typed) && h('p', { class: 'hint', id: 'm-folder' },
      wrong && h('span', { class: 'wrong' }, s.folderWrong, ' '), s.folderNone),
    fileButton('signature-pictures', s.folderSave, async () =>
      [await webPicturesZip(store.job()), fileName(FILE_NAMES[lang].pictures, '.zip')], !isThere),
    chosen === 'photo' && h('p', { class: 'hint' }, s.folderSeen),
  ]
}
