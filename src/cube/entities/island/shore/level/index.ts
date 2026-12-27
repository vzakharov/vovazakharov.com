/**
 * How high the water stands at a point of the island at a moment: metres over
 * the still sea, with the swell, its surf and its swash, and without the wind's
 * waves. Points are in the world frame, moments in seconds into the hour. How
 * wet it leaves the sand is `wetness`'s.
 */

export { shoreClock, waterLevel, waterLevelAt } from './model/water-level';
export { WATER_LEVEL } from './model/water-level.shader.generated';
