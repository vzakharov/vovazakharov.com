/**
 * What the ledger comes to: the world as players have changed it, and all that
 * one player has. The entries it is worked out from are `backend-protocol`'s,
 * and the world before anybody changed it is `world`'s.
 */

export {
  type Altered,
  alteredBy,
  cubonsIn,
  drawnWhen,
  type Emptied,
  type Held,
  type Holdings,
  type InWorld,
  isPinnedThere,
  isTakenIn,
  type Meddled,
  type OfRestroom,
  type Pinned,
  type PinnedBy,
  type PinnedThere,
  type Purse,
  purseOf,
  restroomWhere,
  UNALTERED,
  type WithAltered,
  type WorldAt,
} from './model/altered';
export type { Deed, Deeds, GameAt, WithDeeds } from './model/deeds';
