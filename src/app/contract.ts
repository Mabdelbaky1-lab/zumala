// What the three parts of the page offer each other: the paper with the list (frame), the desk with the pieces (desk), and what stands beside them (more).
// Each part knows the store and this file, and nothing else of the others. So it can be built and tested while the others are still empty.
import type { Both, Coming, Design, Field, Given, Job, Lang, Office, Page, Person, Pictures, Problem, Project, SavedPicture, Settings } from '../lib/index.ts'

export type Tab = 'all' | 'signature' | 'card' | 'greeting' | 'certificate'

/** What is kept, saved and undone. Never changed in place. */
export type Doc = { readonly people: Person[]; readonly office: Office; readonly settings: Settings; readonly given?: Given; readonly sample: boolean }

/** What is on the screen. Not saved, not undone. */
export type View = {
  readonly lang: Lang
  readonly tab: Tab
  readonly person: string                                   // id of the chosen person, '' when the list is empty
  readonly together: boolean                                // all 30 at once
  readonly slip?: 'look' | 'signature' | 'card' | 'greeting' | 'part'      // drawn by the desk
    | 'certificate' | 'crop'                                               // drawn by more, in the place that the desk gives it
  readonly part?: { page: 'front' | 'back' | 'square' | 'upright' | 'certificate'; id: string }
  readonly paper: 'list' | 'bring'                          // 'bring': the paper is wide, a list comes in
  readonly sheet?: 'handout' | 'making' | 'ready'           // drawn by the desk
    | 'letters'                                             // drawn by more
    | 'privacy' | 'about' | 'remove'                        // drawn by the frame
  readonly place: 'list' | 'results' | 'download'           // on a phone
}

export type Store = {
  readonly doc: Doc
  readonly view: View
  readonly pictures: Pictures                               // name → picture. office.logo and person.photo hold the names
  change(next: Partial<Doc>, said?: Both): void             // one step for Undo. said: the message, shown with "Undo"
  show(next: Partial<View>): void
  undo(): boolean
  redo(): boolean
  putPicture(file: Blob, what: 'photo' | 'logo'): Promise<string>   // reads it and gives its new name for person.photo or office.logo. ListError('photo' | 'logo') when it cannot be read
  placePicture(name: string, place: { middle?: { x: number; y: number }; zoom?: number }): void
  open(project: Project, pictures: ReadonlyMap<string, SavedPicture>, forget?: boolean): Promise<void>  // a saved file, or what the browser kept. forget: no step leads back, for "Remove everything"
  toSave(): { project: Project; pictures: ReadonlyMap<string, SavedPicture> }

  // Worked out from doc and pictures, and remembered until something under it changes
  designs(): Design[]
  pages(person: Person): { design: Design; page: Page }[]   // every page of this person, the certificate also when the person is not ticked
  problems(): readonly Problem[]                            // the last complete result. A new one is announced by 'problems'
  coming(): Coming                                          // the occasion of the greeting
  job(more?: Pick<Job, 'progress' | 'signal'>): Job         // for everything that goes out

  on(what: 'doc' | 'view' | 'pictures' | 'problems', act: () => void): () => void
}

/** Offered by the paper */
export type Frame = {
  nextProblem(): void                                       // to the next mistake, with its box open
  openPerson(id: string, field?: Field): void               // the form, with the cursor in this field
  bring(how?: 'paste' | 'file' | 'photos' | 'saved'): void
}
/** Offered by the desk */
export type Desk = {
  handOut(only?: string): void                              // the sheet; with an id: the folder of this person at once
  strip(place: HTMLElement): void                           // on a phone: greeting, card and signature of the chosen person, small and in a row. For the paper, above the list. May be called again at any time
}
/** Offered by more. Each of the first three fills the element that it gets, and may be called again at any time. */
export type More = {
  certificateSlip(place: HTMLElement): void                 // the slip of the tab Certificate
  signaturePicture(place: HTMLElement): void                // "Picture: None, Logo, Photo" inside the slip of the signature
  crop(place: HTMLElement, person: Person): void            // placing one photo
  letters(opener?: HTMLElement): void                       // the window with the signs, the single band and the poster
  calendar(): void                                          // saves the occasions as one file
}
/** The other two, as functions, because each part is put up before the next one exists. */
export type Others = { frame(): Frame; desk(): Desk; more(): More }
export type MountFrame = (paper: HTMLElement, store: Store, others: Others) => Frame       // src/app/frame/index.ts
export type MountDesk = (desk: HTMLElement, store: Store, others: Others) => Desk          // src/app/desk/index.ts
export type MountMore = (store: Store, others: Others) => More                             // src/app/more/index.ts
