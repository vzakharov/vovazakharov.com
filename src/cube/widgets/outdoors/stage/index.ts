/**
 * What the outside's layers share about the cube: whether its ladder still
 * stands, the shadow it casts, and what each of them writes for a drawn point.
 */

export { CUBE_SHADOW } from './lib/cube-shadow.shader.generated';
export {
  CUBE_STATE,
  CUBE_STATE_FLOATS,
  type CubeFrame,
  packCubeState,
} from './lib/cube-state';
export { SCENE_OUTPUT } from './lib/scene-output.shader.generated';
