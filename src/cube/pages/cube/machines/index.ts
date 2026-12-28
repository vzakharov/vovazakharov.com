/**
 * Arcade machines as they stand in the rooms, reckoned and never run: which
 * game each holds, how it is lettered, which are near enough to the eye to
 * live, what light their glass gives, where a player sits. Running them is the
 * sibling `arcade`'s, drawing their glass `painter`'s, the cabinet `decor`'s.
 */

export { type Awake, awakeFor, dueAt, soughtFrom } from './lib/awake';
export { floorGlyphs } from './lib/floor-glyphs';
export { GLASS_PART_NUMBERS } from './lib/glass-parts';
export { meanLight } from './lib/screen-light';
export { centreOf, glidedTo, looksRather, seatAt, takenFrom } from './lib/seat';
export { slotOf } from './lib/slot';
export {
  type Glazing,
  standingIn,
  type StandingMachine,
  type WithMachines,
} from './lib/standing-machines';
