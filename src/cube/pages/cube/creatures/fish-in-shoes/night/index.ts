/**
 * What the fish means to do with a night, room by room, and where: the ways it
 * walks, the places it stops at, the rooms it floods and how it swims there.
 * What is seen of any of that is `acts`.
 */

export { FLOOD_BRIM, floodAt, FLOODS } from './lib/doings';
export { beforeStall } from './lib/spots';
export {
  fishsNight,
  type Night,
  type Round,
  stoodAt,
  type Stretch,
  stretchAt,
} from './lib/stretches';
export { type Swim } from './lib/swim';
