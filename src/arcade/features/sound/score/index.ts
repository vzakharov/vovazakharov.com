/**
 * The music written for a machine's game: the loop that goes round, what takes
 * its place while the hunters are scared, and the short tunes for a coin, a
 * start, a win, a loss and time running out. Playing it is `stage`'s.
 */

export { pitchAt, type Scale, type WithDegree } from './lib/scale';
export type { Jingle } from './model/jingles';
export type { Note, Passage } from './model/note';
export { type Score, scoreOf } from './model/score';
export { gistOf, temperOf } from './model/temper';
