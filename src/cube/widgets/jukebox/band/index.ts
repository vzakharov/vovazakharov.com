/**
 * What the jukebox's songs are played on: strings, winds, keys and drums worked
 * out sample by sample, a note of each at a time and all of them as loud as one
 * another; and who tends to play together. How loud anybody is is `score`'s.
 */

export { type Piece, PIECES } from './config/drums';
export {
  FAMILIES,
  type FamilyName,
  type Part,
  type Touch,
  TOUCHES,
} from './config/families';
export type { Tuning } from './lib/drum';
export {
  beaten,
  HELD_FOR,
  type InstrumentName,
  isHeld,
  noted,
  stopsIn,
} from './lib/sampled';
