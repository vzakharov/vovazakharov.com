/**
 * What it does when, and where: a timetable of a whole night, which needs no
 * room to be seen, and each room of it stretch by stretch as it stands.
 */

export {
  type Doing,
  type Filled,
  FILLING,
  fullIn,
  LAPPED_UP,
  POURS,
} from './lib/doings';
export { BASIN_OFF, type Errand } from './lib/spots';
export {
  catsNight,
  type Night,
  type Round,
  stallSpotIn,
  stoodAt,
  type Stretch,
  stretchAt,
} from './lib/stretches';
export type { Planned } from './lib/timetable';
