/**
 * How high the water stands at a point of the island, in metres over the still
 * sea, the wind's waves left out. Points are in the world frame, moments in
 * seconds into the hour. How wet it leaves the sand is `wetness`'s.
 */

export { shoreClock, waterLevel, waterLevelAt } from './model/water-level';
export { WATER_LEVEL } from './model/water-level.shader.generated';
