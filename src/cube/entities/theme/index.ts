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
  type Vignetted,
  type WallsAround,
  type WallWords,
  wallWords,
} from './kit';
export {
  isPuddle,
  stationArch,
  stationColumn,
  stationDyes,
  stationLook,
} from './station';
