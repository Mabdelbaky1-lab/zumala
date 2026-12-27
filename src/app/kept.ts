// What this browser remembers between two visits: whatever somebody has brought or typed, with its pictures, until they remove it. Of the
// sample alone nothing is kept.
import { openProject, samplePictures, saveProject, type Project, type SavedPicture } from '../lib/index.ts'
import type { Store } from './contract.ts'
import { both, note } from './dom.ts'
import { FIRST_VIEW, hasOwn, SAMPLE } from './store.ts'

// Other projects of the same owner live at the same address, so the names of everything that is kept begin like this.
const NAME = 'zumala'
const WAIT = 500      // ms after the last change

type Kept = { project: Project; pictures: Map<string, SavedPicture>; at: number }
/** What stands under "project": the same as in a saved file, and the time. Each picture stands under "picture:<name>". */
type Entry = Project & { pictures: { name: string; middle?: { x: number; y: number }; zoom?: number }[]; at: number }
const keyOf = (picture: string): string => `picture:${picture}`

const ended = (work: IDBRequest | IDBTransaction, well: 'success' | 'complete'): Promise<void> => new Promise((done, failed) => {
  work.addEventListener(well, () => done())
  for (const badly of ['error', 'abort']) work.addEventListener(badly, () => failed(work.error))
})

/** Open while somebody looks at the page. Then a change can still be written in the moment in which the page is closed. */
let database: IDBDatabase | undefined
/** The keys of the pictures in it. */
let there = new Set<string>()

async function open(make = false): Promise<IDBDatabase> {
  if (database) return database
  const opening = indexedDB.open(NAME)
  opening.onupgradeneeded = () => { // there was none
    if (!make) return opening.transaction!.abort() // whoever only looks does not leave an empty one behind
    opening.result.createObjectStore('kept')
    there = new Set()
  }
  await ended(opening, 'success')
  if (database) opening.result.close() // it was asked twice at the same moment
  // Somebody removes everything, here, in another tab or in the settings of the browser.
  else (database = opening.result).onversionchange = database.onclose = close
  return database
}
function close(): void {
  database?.close()
  database = undefined
}

/**
 * The list of the last visit, or nothing: when there is none, when the browser refuses, or when it is not newer than this time.
 * unreadable: there is one, and this version cannot read it. A newer version may have written it, so nothing is lost yet.
 */
export async function kept(after = 0): Promise<Kept | 'unreadable' | undefined> {
  let isThere = false
  try {
    const transaction = (await open()).transaction('kept'), entries = transaction.objectStore('kept')
    const names = entries.getAllKeys(), values = entries.getAll()
    await ended(transaction, 'complete')
    const all = new Map(names.result.map((name, i) => [String(name), values.result[i]]))
    isThere = all.has('project')
    const { at, pictures, ...raw } = all.get('project') as Entry
    all.delete('project')
    there = new Set(all.keys())
    if (at <= after) return undefined
    // An older version may have written it, so it is checked like a file.
    const file = await saveProject(raw, new Map()), { project } = await openProject(new Uint8Array(await file.arrayBuffer()))
    return { project, at, pictures: new Map(pictures.map(({ name, ...place }) => [name, { ...place, file: all.get(keyOf(name)) }])) }
  } catch { return isThere ? 'unreadable' : undefined }
}

/** What is under the name of a picture never changes, so each one is written only once. */
async function write({ project, pictures }: ReturnType<Store['toSave']>, at: number): Promise<void> {
  const files = new Map([...pictures].map(([name, { file }]) => [keyOf(name), file]))
  const transaction = (database ?? await open(true)).transaction('kept', 'readwrite'), entries = transaction.objectStore('kept')
  const places = [...pictures].map(([name, { middle, zoom }]) => ({ name, middle, zoom }))
  entries.put({ ...project, pictures: places, at } satisfies Entry, 'project')
  for (const [key, file] of files) if (!there.has(key)) entries.put(file, key)
  for (const key of there) if (!files.has(key)) entries.delete(key)
  transaction.commit() // does not wait for this page, because it may be gone in the next moment
  await ended(transaction, 'complete')
  there = new Set(files.keys())
}
const removeList = async (): Promise<void> => ended(indexedDB.deleteDatabase(NAME), 'success')

/** The list that lies there cannot be read. It is only written over when somebody says so. */
let isUnreadable = false

/** The other open tabs. They hear when everything is removed, and when a tab that somebody has just left has written what was new in it. */
let channel: BroadcastChannel | undefined
const NEWER = 'newer', REMOVED = 'removed'
const others = (): BroadcastChannel => (channel ??= new BroadcastChannel(NAME))

/**
 * Keeps every change from the first own person or word on, and takes over what another tab has kept in the meantime, as long as the page is
 * open. at: the time of the list that this tab has begun with, or that there is one that cannot be read.
 */
export function keep(store: Store, begun: number | 'unreadable' = 0): void {
  let at = begun === 'unreadable' ? 0 : begun
  isUnreadable = begun === 'unreadable'
  let timer = 0, isOwn = hasOwn(store.doc), isTaking = false, isTold = false

  const changed = (): void => {
    if (isTaking) return
    clearTimeout(timer)
    const wasOwn = isOwn
    isOwn = hasOwn(store.doc)
    timer = isOwn ? setTimeout(save, WAIT) : 0
    if (wasOwn && !isOwn && !isUnreadable) removeList().catch(() => {}) // only the sample is left. A browser that refuses has kept nothing.
  }
  const save = async (): Promise<void> => {
    clearTimeout(timer)
    timer = 0
    if (isUnreadable) return ask()
    at = Math.max(Date.now(), at + 1)
    try { await write(store.toSave(), at) } catch {
      if (!isTold) note(both(t => t.notes.noStore))
      isTold = true
    }
  }
  const ask = (): void => void note(both(t => t.notes.unreadable), {
    label: both(t => t.notes.anew),
    act: () => {
      isUnreadable = false
      if (isOwn) void save()
      else removeList().catch(() => {})
    },
  })
  /** Tells the other tabs, because one of them may have looked before this was written. */
  const saveNow = async (): Promise<void> => {
    if (!timer) return
    await save()
    others().postMessage(NEWER)
  }
  const look = async (): Promise<void> => {
    if (document.hidden) {
      await saveNow()
      return close() // a tab that sleeps would hold up another one that removes everything
    }
    const newer = await kept(at)
    if (!newer || newer === 'unreadable' || newer.at <= at) return // a tab that comes to the front looks twice at the same moment
    at = newer.at
    isTaking = isOwn = true // what comes from there does not have to be written again
    const { person, together } = store.view
    try { await store.open(newer.project, newer.pictures) } finally { isTaking = false }
    // The same list, only newer: the screen stays as it was.
    if (store.doc.people.some(({ id }) => id === person)) store.show({ person, together })
  }

  if (isUnreadable) ask()
  store.on('doc', changed)
  store.on('pictures', changed)
  document.addEventListener('visibilitychange', look)
  window.addEventListener('focus', look) // two windows beside each other: both are visible all the time
  window.addEventListener('blur', () => void saveNow())
  others().onmessage = ({ data }) => { if (data === NEWER) void look(); else void startAnew(store) }
}

/** The page as somebody finds it who was never here. No step leads back. */
async function startAnew(store: Store): Promise<void> {
  isUnreadable = false // it has gone, too
  await store.open(SAMPLE, await samplePictures(), true)
  store.show(FIRST_VIEW)
}

/** Removes everything from this browser and from all open tabs: the list, the pictures, the language, the files for the work offline. */
export async function forgetAll(store: Store): Promise<void> {
  await startAnew(store) // the sample is not kept, so nothing is written again
  others().postMessage(REMOVED)
  const files = async (): Promise<void> => {
    for (const name of await caches.keys()) if (name.startsWith(NAME)) await caches.delete(name)
  }
  const worker = async (): Promise<void> => { await (await navigator.serviceWorker.getRegistration())?.unregister() }
  const language = async (): Promise<void> => localStorage.removeItem('zumala.lang')
  await Promise.allSettled([removeList(), files(), worker(), language()]) // a browser that refuses one of these has kept nothing there
}
