// Names for files and folders.
import { clean } from './text.ts'

const MOST = 120 // letters. In Arabic each of them takes two bytes, and a file system holds 255.
/**
 * A name that Windows, macOS and phones all accept. Arabic stays Arabic. A long one ends with a whole word. rest: what has to
 * stand at the end, however long the name is.
 */
export function fileName(text: string, rest = ''): string {
  const most = MOST - rest.length, whole = clean(text).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ')
  const end = whole.length > most ? whole.lastIndexOf(' ', most) : whole.length // the last word that fits
  const name = whole.slice(0, end < most / 2 ? most : end).replace(/^[. ]+|[. ]+$/g, '')
  // Names that Windows keeps for itself, whatever stands behind a dot
  return (!name ? '_' : /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name) ? '_' + name : name) + rest
}

/** "Huda", "Huda 2", "Huda 3": two people with the same name do not overwrite each other. */
export function unique(name: string, taken: Set<string>): string {
  let free = name
  for (let n = 2; taken.has(free.toLowerCase()); n++) free = fileName(name, ` ${n}`)
  taken.add(free.toLowerCase())
  return free
}
