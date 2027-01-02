/**
 * How a metro train's carriages are built: each half of one as faces, told in
 * metres from its middle, and the lamps, windows and headlamps light comes
 * from. Where trains are is the world's, which are near the eye `trains`'.
 */

export { coachOf } from './lib/coach';
export type { Rgb } from './lib/dice';
export type { Beams, Fitted, LampRow, Lights } from './lib/fitted';
export { END_AT, NOSE_AT } from './lib/frame';
export { COACH_LAYOUT, type FaceCounts, type Faces, packed } from './lib/pack';
export { TRAIN_PARTS } from './lib/train-parts';
