/**
 * Words written by hand, stroke by stroke, so that each can be shown half
 * written: in marker, as a kids' show title, or scratched into a wall. Only
 * Russian letters, digits and punctuation can be drawn, always as capitals; any
 * other character throws. The TV's dot letters are `tape`'s.
 */

export { inkOf, widthOf } from './layout';
export { nailAt } from './nail';
export { writeScratched } from './scratched';
export type { HandDrawn, Writing } from './write';
export { writeBubble, writePlain } from './write';
