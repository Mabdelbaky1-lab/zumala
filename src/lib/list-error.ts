/** Why a file cannot be read. The sentences for a person are in say.ts. */
export type ListTrouble =
  | 'old-excel' | 'locked' | 'broken' | 'big' | 'empty' | 'not-a-list' | 'no-names' | 'photo' | 'logo' | 'not-saved-here'
  | 'newer'

export class ListError extends Error {
  readonly trouble: ListTrouble
  constructor(trouble: ListTrouble) { super(trouble); this.name = 'ListError'; this.trouble = trouble }
}
