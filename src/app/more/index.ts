// What stands beside the list and the pieces: the certificate, the picture in a signature, placing a photo, the window with the letters,
// and the calendar.
import type { MountMore } from '../contract.ts'
import { certificateSlip } from './certificate-slip.ts'

export const mountMore: MountMore = store => ({
  certificateSlip: place => certificateSlip(place, store),
  signaturePicture() {},
  crop() {},
  letters() {},
  calendar() {},
})
