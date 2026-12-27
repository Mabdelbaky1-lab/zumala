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

const TABLE = /\.(xlsx?|xlsm|csv|tsv|zumala)$/i
/** Of files that came together the one with the list. Beside photos a text is only a text. */
export const listAmong = (files: File[], photos: File[]): File | undefined =>
  files.find(({ name }) => TABLE.test(name)) ?? (photos.length ? undefined : files[0])

const paths = new WeakMap<File, string>()
/** "0101/photo.jpg": a file by itself does not know the folder that it was dropped with. */
export const pathOf = (file: File): string => paths.get(file) ?? file.name

/** Everything that was dropped. The entries have to be asked for at once, because the browser forgets them after the event. */
export async function filesIn({ items, files }: DataTransfer): Promise<File[]> {
  const loose = [...files], entries = [...items].flatMap(item => item.webkitGetAsEntry?.() ?? [])
  if (!entries.some(({ isDirectory }) => isDirectory)) return loose
  return (await Promise.all(entries.map(filesOf))).flat()
}
async function filesOf(entry: FileSystemEntry): Promise<File[]> {
  if (entry.name.startsWith('.')) return [] // what macOS writes into every folder
  if (entry.isFile) {
    const file = await new Promise<File>((done, failed) => { (entry as FileSystemFileEntry).file(done, failed) })
    paths.set(file, entry.fullPath.replace(/^\//, ''))
    return [file]
  }
  const reader = (entry as FileSystemDirectoryEntry).createReader(), all: FileSystemEntry[] = []
  for (;;) { // it gives a hundred at a time
    const some = await new Promise<FileSystemEntry[]>((done, failed) => { reader.readEntries(done, failed) })
    if (!some.length) break
    all.push(...some)
  }
  return (await Promise.all(all.map(filesOf))).flat()
}
