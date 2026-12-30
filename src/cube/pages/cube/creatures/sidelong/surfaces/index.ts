/**
 * Getting about a room by all of its faces: floor, walls and ceiling laid out
 * as one strip along a way, the cheapest of those, and its feet on it.
 */

export { type Bared, baredIn } from './lib/bared';
export { roomAbout } from './lib/crossing';
export { type Dash, dashOver, type Ended, wantsFor } from './lib/dash';
export { type Face, placeUnder, PLANES } from './lib/faces';
export { eachFoot, feetOffGround, perchedAt } from './lib/gait';
export type { Perch } from './lib/strip';
export { type End, type Sill, type Track, trackOver } from './lib/track';
