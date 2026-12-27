/**
 * The hand-drawn line every picture in the clip is made of: the pen, the shapes
 * it outlines and fills, and the chance that makes a line shake the same way
 * each time. x runs right and y down, and angles are degrees clockwise.
 * Handwriting is `lettering`'s.
 */

export { clipped } from './clip';
export type { Figure } from './figure';
export {
  add,
  clamp,
  distance,
  heading,
  lerp,
  mix,
  smoothstep,
  sub,
  times,
  turned,
} from './geometry';
export type { InkStyle, MaybeTilted, Pen, Place } from './ink';
export { at, ink, limb, penAt, STAGE } from './ink';
export { inLayer } from './layer';
export { noise, reseed, rng } from './noise';
export { INK_PALETTE } from './palette';
export type { Path, Point } from './path';
export { ellipse, path, polygon, rect } from './path';
