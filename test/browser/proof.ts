// Runs in a real browser and answers the tests of this folder: they call proof.… in the page that open.mjs has opened.
import { cases } from './cases.ts'
import { canRead, codeBacks, printFile, readBacks, savedCards } from './codes.ts'
import { logoSeen, photoFile, pictureFile } from './files.ts'
import { nameLooks, readNames, sampleStory, tryNames } from './names.ts'
import { start, useFonts } from './office.ts'
import { edges, everyone, everything, folders, measure } from './outputs.ts'
import { social } from './social.ts'
import { describe, pdf, picture, show, showSignature, showWitness } from './witness.ts'

Object.assign(window, { proof: {
  useFonts, start, cases: () => cases().map(({ name }) => name),
  describe, showWitness, showSignature, picture, pdf, show,
  printed: () => cases()
    .filter(({ kind }) => kind !== 'letters')
    .map(({ name, page }) => ({
      name,
      texts: page().items.flatMap(item => (item.kind === 'text' ? item.lines.map(({ text }) => text).join(' ') : [])),
    })),
  readNames, nameLooks, tryNames, sampleStory,
  everyone, folders, everything, edges, measure,
  canRead, codeBacks, readBacks, printFile, savedCards,
  photoFile, pictureFile, logoSeen, social,
} })
