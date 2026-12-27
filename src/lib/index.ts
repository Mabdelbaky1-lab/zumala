// Everything that the screens use. What is not here may change at any time.

// 1. A list comes in
export { mainSheet, openList, openText } from './list.ts'
export { readColumns } from './columns.ts'
export { rowsOf, takePeople } from './people.ts'
export { matchPhotos } from './photos.ts'
export { homeOf, readPhone } from './phone.ts'
export { byName, changedSince, find, givenNow, givenTo, lookMarks, newId, newSince, nextNumber, takeOver, tidyCount, webFrom } from './staff.ts'
export { detailsOf, FIELDS, firstNameOf, languageOf, nameOf, OFFICE_FIELDS } from './person.ts'
export { ListError } from './list-error.ts'
export { latinDigits, shortName, tidyName } from './text.ts'
export { SAMPLE_FIRST, SAMPLE_OFFICE, SAMPLE_PEOPLE, samplePictures } from './sample.ts'

// 2. What a careful colleague would say about it
export {
  accept, checkLogo, checkPage, checkPeople, circleOn, countOf, nextToFix, shortenAll, tidyAll, toFix, withoutSecond,
} from './checks.ts'
export {
  ADJUSTED, changedIn, colleagues, FIELD_NAMES, FILE_NAMES, hiddenRows, INCLUDE_HIDDEN, inDays, LEFT_OUT, linesOf, making,
  mendedIn, messageForAll, MOON, namesFound, nextOccasion, noName, partName, PROGRAMS, question, sentence, tidied, TROUBLE,
  whiteOn,
} from './say.ts'

// 3. The looks, with the choices of the office
export { LOOKS } from './looks.ts'
export {
  changeCorners, changeOf, changeParts, changeWords, designsOf, missingFact, occasionOf, signerOf, START, ticked,
} from './settings.ts'
export { cornersOf } from './change.ts'
export { dress, fieldsIn, forPerson } from './design.ts'
export { contrast, mix, palette } from './colour.ts'
export { occasionsFrom, offeredUntil, today, written } from './occasions.ts'
export { certificateWords, DAYS, greetingWords, hours } from './words.ts'

// 4. On the screen
export { layout } from './layout.ts'
export { browserKit, copy, draw, loadFonts, loadLogo, loadPicture, pngOf, save } from './browser.ts'
export { frameOf, moved, offers, panelFor, partAt, partsIn, photoMoved, resized } from './click.ts'
export { POSTER_FROM, teamCloth, teamSheets } from './poster.ts'
export { bandToSave, letterSigns, ribbon, wovenName } from './ribbon.ts'
export { letters } from './weave.ts'

// 5. What goes out
export { packageName, packageZip, piecesIn, sizesOf } from './package.ts'
export {
  cardsZip, contactsFile, detailsFor, folderFiles, foldersZip, greetingFiles, greetingsZip, isWebFolder, pagePdf, pagesOf,
  posterPages, posterPdf, PRINT_DPI, printPdf, signaturesOf, webPicturesZip,
} from './handover.ts'
export { messageFor } from './signature.ts'
export { everyonePage, leadsToPhotos, phonesLeftOut } from './everyone.ts'
export { calendarOf } from './calendar.ts'
export { writeXlsx } from './xlsx.ts'
export { isProject, LONGEST_DETAIL, LONGEST_WORDS, openProject, saveProject } from './project.ts'
export { fileName } from './files.ts'
export { pause } from './zip.ts'

export type { DrawOptions, Loaded, Pictures } from './browser.ts'
export type { Change, Changes, Corners } from './change.ts'
export type { Code, Problem, Scope } from './checks.ts'
export type { Offer, Panel } from './click.ts'
export type { Colour, Palette, Role } from './colour.ts'
export type { Column, Reading, Use } from './columns.ts'
export type {
  Choices, Design, Format, Kind, Layer, Letters, Look, Offered, Part, Phrase, Phrases, QrCode, Shape, Words,
} from './design.ts'
export type { EveryoneOptions, EveryoneParts, Font } from './everyone.ts'
export type { Job, Signatures, Step, Where } from './handover.ts'
export type { Kit, Picture } from './layout.ts'
export type { List, Sheet, Table } from './list.ts'
export type { ListTrouble } from './list-error.ts'
export type { Logo } from './logo.ts'
export type { Coming, Day, Occasion } from './occasions.ts'
export type { Contents, Entry } from './package.ts'
export type { Box, Item, Page } from './page.ts'
export type { LeftOut, Taken } from './people.ts'
export type { Detail, Details, Field, Office, OfficeField, Person, Version } from './person.ts'
export type { Matched } from './photos.ts'
export type { Country, Phone } from './phone.ts'
export type { Project, SavedPicture } from './project.ts'
export type { Act, Line, Said } from './say.ts'
export type { Offering, Settings } from './settings.ts'
export type { Signature } from './signature.ts'
export type { Changed, Given, Piece } from './staff.ts'
export type { Both, Dir, Lang } from './text.ts'
export type { Certificate, Facts } from './words.ts'
