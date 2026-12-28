/**
 * The piles a player's sheets fall into, and the one that is out as a walk has
 * it: where before the eyes it is held, and its pinning to a wall. The hands
 * that hold it are `player`'s; its place on the wall is `decor`'s.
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
