/**
 * The meadow's colours, its ink lines and shadows as outlines still to be
 * filled, and its synthesizer: the tones and noise its voices are made of, and
 * how loud they come out together.
 */

export {
  bakeTiles,
  onPixels,
  pictureColumns,
  type Span,
  SUPERSAMPLE,
} from './baking';
export { hazeTone } from './haze-tone';
export type { CircleFigure, TappedFigure } from './hit-areas';
export {
  awayAngle,
  castShadow,
  facingArc,
  INK_REACH,
  inkFor,
  lineInk,
  litSide,
  outwardNormals,
  type ShadowLayer,
  taperedLine,
  type Translucent,
  weightedOutline,
} from './ink';
export { PALETTE } from './palette';
export { DUSK } from './palette-dusk';
export { type Band, type HissPart, loudest, type Part } from './part-loudness';
export {
  type Attacked,
  brownNoise,
  type Envelope,
  envelopeAt,
  panned,
  PENTATONIC,
  type Pitched,
  type Sustained,
  swell,
  tone,
  type Voice,
  type Voiced,
} from './synth';
