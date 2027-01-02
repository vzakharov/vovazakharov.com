/**
 * A canvas as the page holds it: its pixels, fitted to the screen's, what
 * draws on it, and when it is to be fitted again. The component that keeps one
 * painted is `shared/ui`'s.
 */

export { contextOf, fitCanvas, pixelsOf } from './fit-canvas';
export { onRefit } from './on-refit';
