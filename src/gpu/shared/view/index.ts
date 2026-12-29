/**
 * Where a scene is seen from: vectors, the matrices of a view and a lens, and
 * the line of sight through a pixel. Right-handed, y up, matrices column-major;
 * depth is reversed, 1 at the near plane and 0 at the far one.
 */

export { inverse, multiply } from './matrix';
export { lookAlong, perspective } from './projection';
export { SIGHT_LINE } from './sight-line.shader.generated';
export {
  cross3,
  dot3,
  moved,
  scaled,
  type Seen,
  unit3,
  type Vec3,
  type WithEye,
} from './vec3';
