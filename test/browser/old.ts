// A browser that nobody has updated for years: Chrome 110, Firefox 115 or Safari 16.4. The page has to work in it.

/** What at least one of the three does not have, by the object that it belongs to. */
const LATER: Record<string, string> = {
  // The language. The type check refuses most of these as well, see "lib" in tsconfig.json.
  Map: 'groupBy',
  Object: 'groupBy',
  Array: 'fromAsync',
  Promise: 'withResolvers try',
  RegExp: 'escape',
  Uint8Array: 'fromBase64 fromHex',
  Intl: 'DurationFormat Segmenter',
  'Set.prototype': 'union intersection difference symmetricDifference isSubsetOf isSupersetOf isDisjointFrom',
  'String.prototype': 'isWellFormed toWellFormed',
  'Uint8Array.prototype': 'toBase64 toHex setFromBase64 setFromHex',
  'ArrayBuffer.prototype': 'resize transfer transferToFixedLength',
  'Iterator.prototype': 'map filter some every find reduce flatMap forEach take drop toArray',
  // The browser
  AbortSignal: 'any',
  URL: 'canParse parse',
  Document: 'parseHTML parseHTMLUnsafe',
  'Document.prototype': 'startViewTransition caretPositionFromPoint',
  'Element.prototype': 'checkVisibility getHTML setHTML setHTMLUnsafe moveBefore',
  'HTMLElement.prototype': 'showPopover hidePopover togglePopover',
  'HTMLDialogElement.prototype': 'requestClose',
  window: 'requestIdleCallback scheduler EyeDropper showOpenFilePicker showSaveFilePicker showDirectoryPicker Iterator',
}
const later = Object.entries(LATER).flatMap(([owner, names]) => names.split(' ').map(name => ({ owner, name })))

/** Code that takes all of it away, before the page begins. */
export const PHONE_OF_2022 = later.map(({ owner, name }) => `delete ${owner}.${name}\n`).join('')

/** The same for code that no test happens to run: what it asks for that such a browser does not have. */
export const newerIn = (code: string): string[] => later.flatMap(({ owner, name }) => {
  const isOwn = owner.endsWith('.prototype')
  const before = owner === 'Iterator.prototype'
    ? '(?:\\.(?:values|keys|entries)\\(\\)|\\bmatchAll\\([^()]*\\))\\.'
    : isOwn ? '\\.' : owner === 'window' ? '\\b' : `\\b${owner}\\.` // arrays have map() too
  return new RegExp(`${before}${name}${isOwn ? '\\(' : '\\b'}`).exec(code)?.[0] ?? []
})
