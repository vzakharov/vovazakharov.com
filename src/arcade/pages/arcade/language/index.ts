/**
 * The sentences games are written in, as the page shows and changes them: what
 * each word means, what else fits in its place, how one looks in the address,
 * and what is said of a game's trial or of a sentence that makes none. The
 * grammar is `entities/game`'s.
 */

export { CLASSICS } from './config/classics';
export { JOINTS } from './config/glosses';
export {
  laidOut,
  rewritten,
  scriptOf,
  withAct,
  withAnother,
  withDoor,
  withOtherDice,
  withoutAct,
  withoutDoor,
} from './lib/acts';
export { addressOf, FARTHEST, nthFrom, placeAt } from './lib/address';
export { choicesOf, type Glossed } from './lib/choices';
export {
  aimOf,
  plainly,
  summed,
  summedOfParts,
  testers,
  troubleOf,
} from './lib/telling';
export { type Unread, unreadOf } from './lib/unread';
