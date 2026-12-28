/**
 * A floor's whole shader, as WGSL: the stages all floors share, with the
 * materials, light and lens of its own theme. Those three are the `theme`
 * entity's, the vertex stage `mesh`'s, and the lens of an eye outdoors
 * `lens`'s; `painter` compiles the whole.
 */

export { firstFloorThrough, shaderOf } from './lib/shader';
