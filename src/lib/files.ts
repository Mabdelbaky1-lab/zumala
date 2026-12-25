// Names for files and folders.
import { clean } from './text.ts'

const MOST = 80
/** A name that Windows, macOS and phones all accept. Arabic stays Arabic. A long one ends with a whole word. */
export function fileName(text: string): string {
  const whole = clean(text).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ')
  const end = whole.length > MOST ? whole.lastIndexOf(' ', MOST) : whole.length // the last word that fits
  const name = whole.slice(0, end < 40 ? MOST : end).replace(/^[. ]+|[. ]+$/g, '')
  return !name ? '_' : /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(name) ? '_' + name : name // names that Windows keeps for itself
}

/** "Huda", "Huda (2)", "Huda (3)": two people with the same name do not overwrite each other. */
export function unique(name: string, taken: Set<string>): string {
  let free = name
  for (let n = 2; taken.has(free.toLowerCase()); n++) free = `${name} (${n})`
  taken.add(free.toLowerCase())
  return free
}
