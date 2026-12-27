// What the three parts of the page offer each other: the paper with the list (frame), the desk with the pieces (desk), and what
// stands beside them (more). Each part knows the store and this file, and nothing else of the others. So it can be built and
// tested while the others are still empty.
import type {
  Both, Coming, Design, Field, Given, Job, Lang, Office, Page, Person, Pictures, Problem, Project, SavedPicture, Settings,
} from '../lib/index.ts'

export type Tab = 'all' | 'signature' | 'card' | 'greeting' | 'certificate'

/** What is kept, saved and undone. Never changed in place. */
export type Doc = {
  readonly people: Person[]
  readonly office: Office
  readonly settings: Settings
  readonly given?: Given
  readonly sample: boolean
}

/** What is on the screen. Not saved, not undone. */
export type View = {
  readonly lang: Lang
  readonly tab: Tab
  readonly person: string                                   // id of the chosen person, '' when the list is empty
  readonly together: boolean                                // all 30 at once
  readonly slip?: 'look' | 'signature' | 'card' | 'greeting' | 'part'      // drawn by the desk
    | 'certificate' | 'crop'                                               // drawn by more, in the place that the desk gives it
  readonly part?: { page: 'front' | 'back' | 'square' | 'chat' | 'upright' | 'certificate'; id: string }
  readonly paper: 'list' | 'bring'                          // 'bring': the paper is wide, a list comes in
  readonly sheet?: 'handout' | 'making' | 'ready'           // drawn by the desk
    | 'letters'                                             // drawn by more
    | 'privacy' | 'about' | 'remove'                        // drawn by the frame
  readonly place: 'list' | 'results' | 'download'           // on a phone. 'download' comes and goes with the sheets of the desk.
}

export type Store = {
  readonly doc: Doc
  readonly view: View
  /** Name → picture. office.logo and person.photo hold the names. */
  readonly pictures: Pictures

  /** One step for Undo. said: the message, shown with "Undo". */
  change(next: Partial<Doc>, said?: Both): void
  /** What belongs to it follows by itself: { tab: 'card' } also opens the slip of the card and closes whatever was open. */
  show(next: Partial<View>): void
  undo(): boolean
  redo(): boolean
  /** Reads a picture and gives its new name for person.photo or office.logo. ListError('photo' | 'logo') when it cannot be read. */
  putPicture(file: Blob, what: 'photo' | 'logo'): Promise<string>
  placePicture(name: string, place: { middle?: { x: number; y: number }; zoom?: number }): void
  /** A saved file, or what the browser has kept. forget: no step leads back, for "Remove everything". */
  open(project: Project, pictures: ReadonlyMap<string, SavedPicture>, forget?: boolean): Promise<void>
  toSave(): { project: Project; pictures: ReadonlyMap<string, SavedPicture> }

  // Worked out from doc and pictures, and remembered until something under it changes

  designs(): Design[]
  /** Every page of this person, the certificate also when the person is not ticked. */
  pages(person: Person): { design: Design; page: Page }[]
  /** The last complete result. A new one is announced by 'problems'. */
  problems(): readonly Problem[]
  /** The occasion of the greeting. */
  coming(): Coming
  /** For everything that goes out. */
  job(more?: Pick<Job, 'progress' | 'signal'>): Job

  /** Gives the way to stop listening. */
  on(what: 'doc' | 'view' | 'pictures' | 'problems', act: () => void): () => void
}

// A place: one part gives an element, another part fills it. Whoever gives it asks again after every change, so the other one
// does not have to listen for changes.

/** Offered by the paper */
export type Frame = {
  /** To the next mistake, with its box open. */
  nextProblem(): void
  /** The form of this person, with the cursor in this field. */
  openPerson(id: string, field?: Field): void
  bring(how?: 'paste' | 'file' | 'photos' | 'saved'): void
  /** The whole desk while a list comes in (view.paper is 'bring'): the field for a file, or the card of the first person. */
  beside(desk: HTMLElement): void
}

/** Offered by the desk */
export type Desk = {
  /** The sheet, or the files that are being made. With an id: the folder of this person, at once and without a sheet. */
  handOut(only?: string): void
  /** A place on the paper of a phone, above the list: greeting, card and signature of the chosen person, small and in a row. */
  strip(place: HTMLElement): void
}

/** Offered by more */
export type More = {
  /** The slip of the tab Certificate. */
  certificateSlip(place: HTMLElement): void
  /** "Picture: None, Logo, Photo" inside the slip of the signature. */
  signaturePicture(place: HTMLElement): void
  /** The slip of a photo: where it lies in its frame, for this person, and the frame itself, for all. */
  crop(place: HTMLElement, person: Person): void
  /** The window with the signs, the single band and the poster. The focus goes back to the opener. */
  letters(opener?: HTMLElement): void
  /** Saves the occasions as one file. */
  calendar(): void
}

/**
 * The other two. They are functions, because one part is put up after the other: more, desk, frame. Until all of them stand, a
 * part can only ask those before it.
 */
export type Others = { frame(): Frame; desk(): Desk; more(): More }
export type MountFrame = (paper: HTMLElement, store: Store, others: Others) => Frame       // src/app/frame/index.ts
export type MountDesk = (desk: HTMLElement, store: Store, others: Others) => Desk          // src/app/desk/index.ts
export type MountMore = (store: Store, others: Others) => More                             // src/app/more/index.ts
