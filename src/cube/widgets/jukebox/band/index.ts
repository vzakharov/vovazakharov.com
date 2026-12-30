/**
 * What the jukebox's songs are played on: strings, winds, keys and drums worked
 * out sample by sample, a note of each at a time and all of them as loud as one
 * another. Who plays what, and how loud, is `score`'s.
 */

export { type Piece, PIECES } from './config/drums';
export type { InstrumentName } from './config/instruments';
export type { Tuning } from './lib/drum';
export { beaten, HELD_FOR, isHeld, noted, stopsIn } from './lib/sampled';
