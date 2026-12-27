/**
 * One game written as a line that a person can read and type, `hunt by shoot as
 * rail in open #7`: read, spelled, completed by the dice where it leaves
 * something open, and mended where its words do not fit together. Turning it
 * into a design is `compile`'s.
 */

export {
  complete,
  invent,
  type Misfit,
  NOTHING_SAID,
  type Said,
} from './model/invent';
export { mended } from './model/mend';
export { optionsFor } from './model/options';
export {
  type Part,
  PARTS,
  readSentence,
  spell,
  type Unread,
} from './model/sentence';
