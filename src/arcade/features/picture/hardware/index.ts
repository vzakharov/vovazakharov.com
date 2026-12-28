/**
 * The kinds of screen a machine can have, from a colour tube to a panel of
 * lamps: how many dots each has, and how it turns inks into light on the glass.
 * Which of them a given machine has is settled in `kit`.
 */

export {
  type ChipName,
  CHIPS,
  type Develops,
  type WithMonitor,
} from './config/chips';
export { type Beam, beamOf } from './lib/beam';
export { acrossFor } from './lib/dots';
export {
  clash,
  type Copper,
  type Develop,
  four,
  lamps,
  type Phosphor,
  plain,
  screened,
  segments,
  type Tint,
  wordsOf,
} from './lib/raster';
