/**
 * The screens and visits the game is tried on. A check of the layout alone
 * costs milliseconds and runs on every one of `VIEWPORTS`; one that grows
 * forests over many visits, or plays visits out, costs seconds a screen and
 * runs on `OPPOSITE_SCREENS`. Only tests and
 * `src/mushrooms/scripts/sweep-mushrooms.ts` read this.
 */

import { meadowCamera } from './meadow-camera';

/** Each screen as its name, width and height in CSS px. */
export const VIEWPORTS = [
  ['tablet', 1180, 820],
  ['tablet portrait', 820, 1180],
  ['phone', 390, 844],
  ['phone held sideways', 844, 390],
  ['small phone', 320, 568],
  ['desktop', 1920, 1080],
] as const;

/** A screen of `VIEWPORTS`, by name. */
export type Screen = (typeof VIEWPORTS)[number][0];

/** The two of `VIEWPORTS` least alike: a roomy one held sideways, and the narrowest, held upright. */
export const OPPOSITE_SCREENS = VIEWPORTS.filter(
  (screen) => screen[0] === 'tablet' || screen[0] === 'small phone',
);

/** Each of `VIEWPORTS` as named, then the same screen turned a quarter. */
export const EITHER_WAY = VIEWPORTS.flatMap(([name, width, height]) => [
  [name, width, height] as const,
  [`${name} turned`, height, width] as const,
]);

/** The meadow's camera on each screen of `EITHER_WAY`, by its name there. */
export const CAMERAS = EITHER_WAY.map(([name, width, height]) => ({
  name,
  camera: meadowCamera(width, height),
}));

/** A phone narrower than any of `VIEWPORTS`, whose camera the zoom floor holds. */
export const FLOOR_HELD = ['280×600', 280, 600] as const;

/**
 * The small phones held sideways, whose sky is too short for the pickers'
 * top row: the controls' sweeps alone run over them.
 */
export const TURNED_SMALL = [
  ['small phone held sideways', 568, 320],
  ['600×280', 600, 280],
] as const;

/** The seed of each of 2000 visits, spread over the seed space. */
export const VISITS = Array.from(
  { length: 2000 },
  (_, index) => index * 7919 + 3,
);
