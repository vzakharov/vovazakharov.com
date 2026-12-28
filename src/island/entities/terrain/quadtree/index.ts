/**
 * Which tiles to draw from where the eye is: finer close by and along the
 * coast, none past the horizon or out of view, and two that share an edge never
 * more than one level apart. The tiles themselves are `tile`'s.
 */

export { cubeDetailCut } from './model/cube-detail';
export { neighbourLevels } from './model/cube-neighbours';
export { type Filled, selectCubeTiles } from './model/cube-quadtree';
export { frustumOf } from './model/view';
