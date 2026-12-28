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
  floorSource,
  type Furnished,
  GRADE,
  RESTROOM,
  type RestroomScheme,
  restroomScheme,
  roomFlags,
  type RoomState,
  schemeNumber,
  STUFF,
  type Vignetted,
} from './kit';
