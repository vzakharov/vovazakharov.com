/**
 * Letters as pen strokes: Latin capitals, the alphabets the deeper floors
 * invent, and the ink that lays both on a canvas. Lengths are in em: a capital
 * is 1 high and stands on y = 0, x to the right and y up.
 */

export { type Glyph } from './latin';
export { BOARD_NIB, paintStrokes, type Pen } from './paint-strokes';
export {
  bounds,
  isLoop,
  mapped,
  placedAt,
  type Point,
  pointPartWay,
  type Polyline,
  smooth,
} from './polyline';
export { scrawled } from './scrawl';
export { glyphIn, LATIN, type Script, scriptOf } from './script';
export { measure, strokes } from './strokes';
