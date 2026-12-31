/**
 * Players talking to those near them: their speech written in signs by the page
 * they speak into, and drawn from them, in a bubble by whoever sees them.
 * Passing it between pages is `link`'s.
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
export { type Mic, openMic } from './mic';
export { type Said, type Saying, saying } from './saying';
export { scribe } from './scribe';
