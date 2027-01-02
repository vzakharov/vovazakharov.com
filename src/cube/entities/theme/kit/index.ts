/**
 * What every floor's theme is written with, and the restroom the public floors
 * share. A point being shaded is in metres from its room's north-west floor
 * corner: x east, y up, z south.
 */

export { CORE } from './lib/core';
export { faltering } from './lib/faltering';
export { FALTERING } from './lib/faltering.shader.generated';
export { FINISH } from './lib/finish.shader.generated';
export { GRADE } from './lib/grade.shader.generated';
export { HONEYCOMB } from './lib/honeycomb.shader.generated';
export { type Exposed, type Vignetted } from './lib/lens';
export { LIGHT } from './lib/light.shader.generated';
export { LIGHT_WAYS } from './lib/light-ways.shader.generated';
export { LUMA } from './lib/luma.shader.generated';
export { MATH } from './lib/math.shader.generated';
export { ordinary } from './lib/ordinary';
export { RESTROOM } from './lib/restroom.shader.generated';
export { SCENE } from './lib/scene.shader.generated';
export { STUFF } from './lib/stuff.shader.generated';
export { type Shrub, sunlit } from './lib/sun';
export { WALLS } from './lib/walls.shader.generated';
export { type WallsAround, type WallWords, wallWords } from './model/around';
export { MOST_LOOKS, roomFlags } from './model/flags';
export {
  type Counter,
  type RestroomScheme,
  restroomScheme,
  schemeNumber,
} from './model/schemes';
export {
  type Floors,
  floorSource,
  type FloorTheme,
  type Furnished,
  stuffSource,
} from './model/theme';
export { type Wgsl, wgsl } from '@/gpu/shared/shader';
