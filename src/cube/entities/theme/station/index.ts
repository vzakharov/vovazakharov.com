/**
 * What of the metro's look its code goes by too: how one station is told from
 * the next, and where a track's bed is under water. The shaders that draw them
 * are `metro-platform`'s and `metro-station`'s; where they are, `world`'s.
 */

export { PUDDLES } from './config/puddles';
export { STATION_PARTS } from './config/station-parts';
export { isPuddle } from './model/puddle';
export { stationArch } from './model/station-arch';
export {
  stationColumn,
  stationDyes,
  stationLamps,
  stationLook,
} from './model/station-look';
