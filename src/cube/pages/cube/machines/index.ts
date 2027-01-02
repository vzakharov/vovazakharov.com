/**
 * Arcade machines as they stand in the rooms, reckoned and never run: which
 * game each holds, how its tube comes on, which are near enough to live, where
 * one sits. Running them is the sibling `arcade`'s, the cabinet `decor`'s.
 */

export {
  type Awake,
  awakeFor,
  type Centred,
  dueAt,
  soughtFrom,
} from './lib/awake';
export { floorGlyphs } from './lib/floor-glyphs';
export { GLASS_PART_NUMBERS } from './lib/glass-parts';
export { machineCode } from './lib/machine-code';
export { meanLight } from './lib/screen-light';
export { centreOf, glidedTo, looksRather, seatAt, takenFrom } from './lib/seat';
export { slotOf } from './lib/slot';
export {
  type Glazing,
  standingIn,
  type StandingMachine,
  type WithMachines,
} from './lib/standing-machines';
export type { WithWaking } from './lib/waking';
