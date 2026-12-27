/**
 * The rules of flight: which perches are barred to an insect, the leg it takes,
 * how long it stays under a cap after a shower, and what a release, a tap and
 * the clock do to all the insects together.
 */

export { airAlofts, EVERY_ONE } from './air/index.node-safe';
export { firstFlight, nextFlight } from './route/index.node-safe';
export { type Perches, type Sight } from './route/index.node-safe';
export {
  blockedFor,
  flowerFreed,
  givesWay,
  type Held,
  isSeat,
} from './route/index.node-safe';
export { LINGER_MS, lingerOf } from './route/index.node-safe';
export {
  INSECT_LIMITS,
  released,
  startled,
  type Swarm,
  ticked,
} from './swarm/index.node-safe';
