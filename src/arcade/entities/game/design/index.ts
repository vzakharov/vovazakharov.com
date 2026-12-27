/**
 * A game's rules and boards as plain data: the kinds of thing in it, what
 * happens when two meet, what is wanted, and how the player moves. Lengths are
 * in cells, speeds in cells a second, times in ticks, 30 to a second. `grammar`
 * writes a design and `engine` plays it.
 */

export { FOUR_WAYS } from './config/four-ways';
export { type Faller, isFaller, isPlumb, isToPoint } from './config/slopes';
export * from './lib/makers';
export { everyShape, formsOf } from './lib/shapes';
export * from './model/design';
export * from './model/kinds';
