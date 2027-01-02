/**
 * The canvas a map is drawn on, as big as its box at the screen's density, and
 * the colours the stylesheet gives the map. Sizes are in CSS pixels, but for a
 * stretched drawing's own. What is drawn on it is `drawing`'s.
 */

export { fitted, sizeOf } from './ui/fitted';
export { MapCanvas } from './ui/map-canvas';
export { type Palette, paletteOf } from './ui/palette';
