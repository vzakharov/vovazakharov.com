/**
 * How each floor looks and sounds: a shader for its materials, light and lens,
 * what is heard there, and which things furnish its rooms. Those things are
 * built and placed by `decor`; the rooms themselves are `world`'s.
 */

export { themeOf } from './catalogue';
export {
  CORE,
  type Counter,
  type Exposed,
  FALTERING,
  faltering,
  floorSource,
  type Furnished,
  GRADE,
  RESTROOM,
  type RestroomScheme,
  restroomScheme,
  roomFlags,
  schemeNumber,
  STUFF,
  stuffSource,
  type Vignetted,
  type WallsAround,
  type WallWords,
  wallWords,
} from './kit';
export {
  isPuddle,
  STATION_PARTS,
  stationArch,
  stationColumn,
  stationDyes,
  stationLamps,
  stationLook,
} from './station';
