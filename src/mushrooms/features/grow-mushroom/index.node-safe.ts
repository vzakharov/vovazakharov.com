/**
 * The rules a new mushroom comes up by: room that keeps it and the others in
 * sight and in a finger's reach, and a spore's life, from the tap that drops it
 * to the shower it sprouts in. Times are in ms, on the clock the insects and
 * the weather share.
 */

export {
  sown,
  SPORE_DWELL_MS,
  SPORE_FALL_MS,
  SPORE_SEATS,
  type Spored,
  type SporeTap,
  SPROUT_WINDOW_MS,
  sproutedInRain,
  sproutMoment,
  unsown,
} from './model/sprouting';
export { patchlessIn } from './ui/mushroom-patch';
export {
  type EveryButton,
  type GrowingStand,
  growingStandOf,
  keptRoom,
  roomFor,
  SPORE_REACH,
} from './ui/mushroom-room';
export type { Popping } from './ui/spore-bed';
export { sporeOnTap } from './ui/spore-seats';
export { dotInSight } from './ui/spore-sight';
