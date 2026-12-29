/**
 * The flight of the meadow's insects, none of it drawn: where each goes next
 * and when, the spots in the air it hovers at, and who flies in or leaves.
 * Where on the screen a perch stands, and an insect on it, is `perch`'s.
 */

export {
  airAloftOf,
  airAlofts,
  airOf,
  airSpots,
  type Alofted,
  clumpRow,
} from './air';
export { crowdings, seatsWith, type Track } from './air';
export { type Sight } from './route';
export { isSeat } from './route';
export { wingsShut } from './route';
export { caughtAloft, isShying } from './swarm';
