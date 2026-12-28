/**
 * A game's rules and boards as plain data, which `grammar` writes and `engine`
 * plays. Lengths are in cells, speeds in cells a second, times in ticks, 30 to
 * a second.
 */

export { FOUR_WAYS } from './config/four-ways';
export { type Faller, isFaller, isPlumb, isToPoint } from './config/slopes';
export * from './lib/makers';
export { everyShape, formsOf } from './lib/shapes';
export * from './model/design';
export * from './model/kinds';
