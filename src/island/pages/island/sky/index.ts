/**
 * The sky in numbers: the hour, the sun and moon it puts up, the light they lay
 * on the ground, the air that light crosses, and how high and how wide clouds
 * are. Drawing it is a painter's; the real look takes its air from `nature`'s
 * `air` and the sizes of its clouds from its own `clouds`.
 */

export {
  adaptedTo,
  airAtEye,
  EXCESS_LEAST_STEEP,
  GAS,
  GAS_PER_METRE,
  HAZE,
  HAZE_PER_METRE,
  type Layer,
  LIGHT_PER_METRE,
  lightThrough,
  SHADOW,
  SPACE_COLOUR,
  tintOf,
} from './lib/air';
export {
  CELL_METRES,
  CELL_WAVES,
  cloudClockAt,
  HIGHEST_TOP,
  ICE_AT,
  LOWEST_BASE,
  MAP_WAVES,
  MESO_WAVES,
  STORM_LIVES,
  STORMS_ROUND,
  STREAK_WAVES,
  STREET_WAVES,
  WEATHER_AT,
} from './lib/clouds';
export {
  advance,
  dayHours,
  daylight,
  heavensAt,
  OPENING_CLOCK,
  solarHours,
  SUN_ELEVATION,
} from './lib/day';
export {
  GROUND_FILL_COLOUR,
  lampsAt,
  LAND_IRRADIANCE,
  MOON_COLOUR,
  MOON_SHARE,
  NIGHT_SKY_COLOUR,
  NIGHT_SKY_INTENSITY,
  SEA_IRRADIANCE,
  SKY_COLOUR,
  SKY_INTENSITY,
  SUN_COLOUR,
} from './lib/lamps';
export { skyColour } from './lib/sky-colour';
export { CLIMB_KEPT, eyeKeeps, intensityFor } from './lib/sun';
