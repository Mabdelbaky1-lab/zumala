// Files from this computer: chosen in a window, or dropped on the page, also a whole folder.
import { h } from '../dom.ts'

export const LISTS = '.xlsx,.xls,.xlsm,.csv,.tsv,.txt,.zumala'
export const PHOTOS = 'image/*,.heic,.heif'

/** The one field for files of the paper. Nobody sees it: a button opens it. */
export function chooser(): { field: HTMLElement; choose(accept: string, many: boolean, take: (files: File[]) => void): void } {
  let take: (files: File[]) => void = () => {}
  const field = h('input', {
    type: 'file', hidden: true, class: 'f-file',
    onchange: () => {
      const files = [...field.files ?? []]
      field.value = '' // so the same file can be chosen again
      if (files.length) take(files)
    },
  })
  return {
    field,
    choose(accept, many, act) {
      take = act
      field.accept = accept
      field.multiple = many
      field.click()
    },
  }
}

/** Everything that was dropped. The entries have to be asked for at once, because the browser forgets them after the event. */
export async function filesIn({ items, files }: DataTransfer): Promise<File[]> {
  const loose = [...files], entries = [...items].map(item => item.webkitGetAsEntry?.()).filter(entry => entry !== null && entry !== undefined)
  if (!entries.some(({ isDirectory }) => isDirectory)) return loose
  return (await Promise.all(entries.map(filesOf))).flat()
}
async function filesOf(entry: FileSystemEntry): Promise<File[]> {
  if (entry.name.startsWith('.')) return [] // what macOS writes into every folder
  if (entry.isFile) return [await new Promise<File>((done, failed) => { (entry as FileSystemFileEntry).file(done, failed) })]
  const reader = (entry as FileSystemDirectoryEntry).createReader(), all: FileSystemEntry[] = []
  for (;;) { // it gives a hundred at a time
    const some = await new Promise<FileSystemEntry[]>((done, failed) => { reader.readEntries(done, failed) })
    if (!some.length) break
    all.push(...some)
  }
  return (await Promise.all(all.map(filesOf))).flat()
}
