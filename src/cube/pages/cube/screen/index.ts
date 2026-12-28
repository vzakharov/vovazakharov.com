/**
 * What a page's drawing has to know of the screen: whether the player asks for
 * stillness, whether the walk is hidden behind something, and how many pixels a
 * canvas takes. An arcade machine's own screen is its glass, and `painter`
 * draws it.
 */

export { stillAsked } from './lib/still-asked';
export { cover, isCovered } from './ui/covered';
export { contextOf, fitCanvas, pixelsOf } from './ui/fit-canvas';
