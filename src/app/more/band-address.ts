// The address that opens the window with the letters, also with the name of a friend: …/?lang=ar#letters=نورة. A browser sends nothing
// behind the # to any server, so the name stays between the two of them.
import type { Lang } from '../../lib/index.ts'

const HERE = 'letters'
/** The letters that the field takes. So many still stand on one band and can be told apart. */
export const LONGEST = 48

/** Nothing that cannot be seen: no line break, nothing that turns the text around it, and no half of a sign, which has no address. */
export const readable = (typed: string): string => typed.slice(0, LONGEST).replace(/\p{C}/gu, '')

/**
 * The name behind the #, '' when there is only the window, and nothing when the address asks for something else. It comes from a stranger:
 * whoever shows it writes it as text.
 */
export function nameIn(hash: string): string | undefined {
  const [place, ...name] = hash.split('=')
  if (place !== `#${HERE}`) return undefined
  try {
    return readable(decodeURIComponent(name.join('='))).trim()
  } catch { // somebody has cut the address in the middle of a letter
    return ''
  }
}

/** The address of this band, for somebody who reads this language. page: where the page stands now. */
export function addressOf(page: string, lang: Lang, name: string): string {
  const url = new URL(page)
  url.search = `?lang=${lang}`
  url.hash = `${HERE}=${encodeURIComponent(readable(name).trim())}`
  return url.href
}
