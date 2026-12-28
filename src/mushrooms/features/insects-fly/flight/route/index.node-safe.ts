/**
 * How a leg is chosen: what the rain and the dusk leave on offer, what the
 * other insects rule out, and the perch drawn from the rest. The draw comes of
 * the insect's seed and how many legs it has flown, so a replay flies the same.
 */

export { firstFlight, flightAway, isOffered, nextFlight } from './model/flight';
export type { Crowding, Pairing, Perches, Sight } from './model/offered';
export {
  blockedFor,
  flowerFreed,
  givesWay,
  type Held,
  isSeat,
  type OnPerch,
} from './model/perch-room';
export { type Dusked, roostedPerches, sitsOut } from './model/roost';
export {
  dashesForCover,
  LINGER_MS,
  lingerOf,
  shelteredPerches,
  type Showered,
  stayingDry,
} from './model/shelter';
