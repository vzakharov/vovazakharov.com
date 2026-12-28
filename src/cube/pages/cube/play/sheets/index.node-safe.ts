/**
 * The piles a player's sheets fall into, the one on top of them all, and the
 * one that is out as a walk has it: where before the eyes it is held, to lie
 * just where the page shows it, and its pinning to a wall. The hands that hold
 * it are `player`'s; the place for it on the wall is `decor`'s.
 */

export { heldPlace } from './lib/held-place';
export {
  type OwnSheet,
  type Pile,
  pilesOf,
  type Put,
  sheetOnTop,
  type Swapping,
  type WithPiles,
} from './lib/piles';
export { type Hanging, type SheetHooks, walkSheet } from './ui/walk-sheet';
