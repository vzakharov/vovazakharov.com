/**
 * Players talking to those near them: their speech written in signs by the page
 * they speak into, and drawn from them, in a bubble by whoever sees them.
 * Passing it between pages is `link`'s.
 */

export { type Drawn, type Inked, talkDrawn, type Talker } from './bubble';
export { unrolled } from './ink';
export { lastOf, momentOf, straight, type Talk, talkAfter } from './line';
export { type Mic, type MicTrouble, openMic } from './mic';
export { type Dictated, scribe } from './scribe';
