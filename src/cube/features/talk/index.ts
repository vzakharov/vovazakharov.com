/**
 * Players talking to those near them: their speech written in signs by the page
 * they speak into, and drawn as a bubble by the pages of those who see them.
 * Passing it between pages is `link`'s.
 */

export { type Drawn, type Inked, talkDrawn, type Talker } from './bubble';
export { type Talk, talkAfter } from './drawing';
