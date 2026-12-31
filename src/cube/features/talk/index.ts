/**
 * Players talking to those near them: their speech written in signs by the page
 * they speak into, and drawn from them, in a bubble by whoever sees them.
 * Passing it between pages is `link`'s.
 */

export { type Inked, talkDrawn } from './bubble';
export { unrolled } from './ink';
export { lastOf, momentOf, straight, type Talk, talkAfter } from './line';
export { type Mic, openMic } from './mic';
export { type Said, type Saying, saying } from './saying';
export { scribe } from './scribe';
