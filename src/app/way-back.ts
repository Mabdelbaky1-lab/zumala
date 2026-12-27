// Below 1280 pixels there is one thing at a time, and it feels like an app: so the way back of a phone closes what is open and leads to
// the list, and not out of the page. And nobody leaves the page by accident while something would be lost.
import type { Store, View } from './contract.ts'
import { ROOMY } from './dom.ts'

const AWAY = 'away'

/** Somebody is away from the list: at the results, at the download, in a small window, or while a list comes in. */
const isAway = ({ place, paper, sheet }: View): boolean => place !== 'list' || paper === 'bring' || !!sheet

/** One step in the history of the browser stands for all of it. */
export function watchWayBack(store: Store): void {
  const roomy = matchMedia(ROOMY), addressNow = (): string => location.pathname + location.search + location.hash
  let hasStep = history.state === AWAY, isLeaving = false, address = addressNow() // the page was loaded again in the middle
  const look = (): void => {
    address = addressNow()
    const away = isAway(store.view) && !roomy.matches
    if (isLeaving || away === hasStep) return
    hasStep = away
    if (away) history.pushState(AWAY, '')
    else {
      isLeaving = true // the list was reached in another way, so the step is taken back
      history.back()
    }
  }
  addEventListener('popstate', () => {
    const before = new URL(address, location.href), had = hasStep
    if (isLeaving) {
      isLeaving = false
      history.replaceState(history.state, '', address) // the place before this one still had the old language, or the name of a band
      return look() // somebody may have gone away again in the meantime
    }
    hasStep = history.state === AWAY
    if (location.hash && location.hash !== before.hash) return look() // no way back: somebody has asked for another band
    if (location.search !== before.search) history.replaceState(history.state, '', before.search || location.pathname)
    const { sheet, place } = store.view
    if (!had || hasStep || !isAway(store.view)) return
    // A small window lies over a place: first it goes, and then the place.
    if (sheet && place !== 'download') store.show({ sheet: undefined })
    else store.show({ place: 'list', paper: 'list' })
    look()
  })
  store.on('view', look)
  look()
}

const reasons = new Set<string>()
const ask = (event: Event): void => event.preventDefault() // the browser asks in its own words
/** Whoever reloads or closes the page is asked first, as long as there is one reason for it. */
export function askBeforeLeaving(reason: 'making' | 'saving' | 'bringing', isOn: boolean): void {
  if (isOn) reasons.add(reason)
  else reasons.delete(reason)
  // Only while it is needed: with such a listener some browsers never bring a page back at once.
  if (reasons.size) addEventListener('beforeunload', ask)
  else removeEventListener('beforeunload', ask)
}
