// What the parts of the desk share: the store, the other parts of the page, and the tools that stay from one drawing to the next.
import type { Others, Store } from '../contract.ts'
import type { Easel, Gallery } from './easel.ts'
import type { Letters } from './letter.ts'
import type { Saver } from './saving.ts'

export type Bench = {
  store: Store
  others: Others
  easel: Easel
  /** The small pictures in the slips: looks, occasions. */
  tiles: Gallery
  letters: Letters
  saver: Saver
  /** What is unfolded in the slips, by its name. It stays open while everything around it is drawn again. */
  unfolded: Set<string>
  redraw(): void
}
