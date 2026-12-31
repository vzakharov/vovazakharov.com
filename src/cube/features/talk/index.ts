/**
 * Players talking to those near them: their speech written in signs by the page
 * they speak into, then drawn in a bubble where others see them and said by the
 * cube's mouth where others hear them. Passing it between pages is `link`'s.
 */

export { bubbleOf, type Inked, talkDrawn } from './bubble';
export { figureOf, LOUDSPEAKER } from './drawing';
export { unrolled } from './ink';
export {
  lastOf,
  momentOf,
  type Spot,
  straight,
  type Talk,
  talkAfter,
} from './line';
export { SAID_AT } from './listening';
export { type Mic, openMic } from './mic';
export { type Saying, saying } from './saying';
export { scribe } from './scribe';
