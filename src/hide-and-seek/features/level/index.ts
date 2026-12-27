/**
 * One floor of the cube laid out flat round a room, and what an eye on it sees
 * past walls and doors. In room sides, x east and y south of that room's
 * north-west corner.
 */

export {
  isInView,
  type Level,
  levelAbout,
  sightAlong,
  standsOpen,
  walls,
} from './model/level';
