/**
 * The clear air and the sun in it, in two models: the island's own, a formula
 * for an eye at sea level under a sun that stands still, and `AirTables`, for
 * any planet, height and hour. The clouds, and the sky with them in it, are
 * `sky`'s.
 */

export { AERIAL } from './aerial.shader.generated';
export { AIR_LIGHT } from './air-light.shader.generated';
export { AIR } from './air-medium';
export { AIR_GROUP } from './air-slot';
export { type AirTables, type AirView, createAirTables } from './air-tables';
export { daylightWhite } from './atmosphere';
export { CLEAR_SKY } from './clear-sky.shader.generated';
export { DAYLIGHT } from './daylight.shader.generated';
export { SUN } from './sun';
export { SUN_GLOW } from './sun-glow.shader.generated';
