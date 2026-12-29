/**
 * Words written by hand, stroke by stroke, so that each can be shown half
 * written. Only Russian letters, digits and punctuation can be drawn, always as
 * capitals; any other character throws.
 */

export { inkOf, widthOf } from './layout';
export { nailAt } from './nail';
export { writeScratched } from './scratched';
export type { HandDrawn, Writing } from './write';
export { writeBubble, writePlain } from './write';
