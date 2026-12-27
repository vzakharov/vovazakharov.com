/**
 * What the sea, the sand and the light ask of the land they are put in: its
 * height and wetness, the water at its shore, and the shadows on it. Each is a
 * slot the scene fills with a shader of its own, and `worldSource` throws on
 * one left empty.
 */

export { GROUND_SHAPE } from './ground-shape.shader.generated';
export { GROUND_WETNESS } from './ground-wetness.shader.generated';
export { SHORE_WATER } from './shore-water.shader.generated';
export { SUN_SHADOW } from './sun-shadow.shader.generated';
export { supplies, worldSource } from './world';
