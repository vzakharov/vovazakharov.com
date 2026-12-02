import { cross, unit, type Vec3 } from '@/island/shared/globe';

/** Closest the camera sees, metres: the eye is never under two metres up. */
export const NEAR = 0.5;

/** Which way a camera faces, in the world. */
export type Facing = {
  /** Unit vector the camera looks along. */
  readonly forward: Vec3;
  /** Unit vector screen-up points along, square to `forward`. */
  readonly up: Vec3;
};

/** A camera's facing and how much it takes in. */
export type Lens = Facing & {
  /** Vertical field of view, radians. */
  readonly fov: number;
};

/** The camera's axes in the world: its facing, and screen-right. */
export type CameraAxes = Facing & { readonly right: Vec3 };

/** The axes of a camera looking along `forward` with screen-up toward `up`. */
export function cameraAxes(forward: Vec3, up: Vec3): CameraAxes {
  const right = unit(cross(forward, up));
  return { right, up: cross(right, forward), forward };
}

/**
 * The matrix from world metres about the eye to clip space, column-major,
 * for a camera of vertical field `fov` on a screen `aspect` wide per unit of
 * height: an infinite far plane and reverse-Z, so clip `z / w` is
 * `NEAR / view depth` — 1 at the near plane, falling to 0 at infinity, where
 * a float depth keeps its precision from two metres to orbit.
 */
export function viewProjection(
  { right, up, forward }: CameraAxes,
  fov: number,
  aspect: number,
): Float32Array {
  const y = 1 / Math.tan(fov / 2);
  const x = y / aspect;
  // Row r of the product: clip x = x·(right·p), y = y·(up·p), z = NEAR,
  // w = forward·p.
  return new Float32Array([
    x * right[0],
    y * up[0],
    0,
    forward[0],
    x * right[1],
    y * up[1],
    0,
    forward[1],
    x * right[2],
    y * up[2],
    0,
    forward[2],
    0,
    0,
    NEAR,
    0,
  ]);
}
