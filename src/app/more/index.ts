// What stands beside the list and the pieces: the certificate, the picture in a signature, placing a photo, the window with the letters,
// and the calendar.
import type { MountMore } from '../contract.ts'
import { OPEN } from '../open.ts'
import { saveCalendar } from './calendar-file.ts'
import { certificateSlip } from './certificate-slip.ts'
import { lettersWindow } from './letters.ts'
import { photoPanel } from './photo-panel.ts'
import { signaturePicture } from './signature-picture.ts'

export const mountMore: MountMore = store => ({
  certificateSlip(place) { if (OPEN.certificate) certificateSlip(place, store) },
  signaturePicture(place) { if (OPEN.signaturePicture) signaturePicture(place, store) },
  crop: photoPanel(store),
  letters: lettersWindow(store),
  calendar() { if (OPEN.calendar) saveCalendar(store) },
})
