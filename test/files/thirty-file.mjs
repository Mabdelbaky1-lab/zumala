// The office of thirty as a file that somebody has saved for next time, with the photos of this folder. So a test can bring it into the
// finished page the way a person does.
import { readdir, readFile } from 'node:fs/promises'
import { matchPhotos, saveProject, START } from '../../src/lib/index.ts'
import { SAMPLE_OFFICE, SAMPLE_PEOPLE } from './thirty.ts'

const photo = async name => ({ file: new Blob([await readFile(new URL(encodeURIComponent(name), new URL('photos/', import.meta.url)))]) })

export async function thirtyFile() {
  // Nobody can tell by its name whose IMG_4471 is, and Waleed has sent two
  const found = new Map([...matchPhotos(await readdir(new URL('photos/', import.meta.url)), SAMPLE_PEOPLE).found, ['p1', 'waleed.jpg'], ['p28', 'IMG_4471.jpg']])
  const pictures = new Map([['logo', { file: new Blob([await readFile(new URL('logos/white-box.jpg', import.meta.url))]) }]])
  for (const person of SAMPLE_PEOPLE) if (person.photo) pictures.set(person.photo, await photo(found.get(person.id)))
  const project = await saveProject({ people: SAMPLE_PEOPLE, office: SAMPLE_OFFICE, settings: START, sample: true }, pictures)
  return Buffer.from(await project.arrayBuffer())
}
