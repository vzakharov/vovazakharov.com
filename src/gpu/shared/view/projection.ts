import { cross3, dot3, unit3, type Vec3 } from './vec3';

/** `a` scaled by `s` plus `b` scaled by `t`. */
const blend = (a: Vec3, s: number, b: Vec3, t: number): Vec3 => [
  a[0] * s + b[0] * t,
  a[1] * s + b[1] * t,
  a[2] * s + b[2] * t,
];

/**
 * A right-handed view from `eye` along `ahead`, y up, the head then tipped
 * `roll` radians clockwise about its gaze.
 */
export function lookAlong(eye: Vec3, ahead: Vec3, roll = 0): Float32Array {
  const back = unit3([-ahead[0], -ahead[1], -ahead[2]]);
  const level = unit3(cross3([0, 1, 0], back));
  const upright = cross3(back, level);
  const right = blend(level, Math.cos(roll), upright, -Math.sin(roll));
  const up = blend(upright, Math.cos(roll), level, Math.sin(roll));
  return Float32Array.of(
    right[0],
    up[0],
    back[0],
    0,
    right[1],
    up[1],
    back[1],
    0,
    right[2],
    up[2],
    back[2],
    0,
    -dot3(right, eye),
    -dot3(up, eye),
    -dot3(back, eye),
    1,
  );
}

/**
 * A perspective `fovY` radians tall and `aspect` wide per unit of height,
 * onto WebGPU's clip depth reversed, `near` at 1 and `far` at 0: a float
 * depth buffer then keeps its precision far from the eye, where a forward
 * one spends it all on the first few near-plane widths. Pairs with a depth
 * cleared to 0 and compared `greater`.
 */
export function perspective(
  fovY: number,
  aspect: number,
  near: number,
  far: number,
): Float32Array {
  const f = 1 / Math.tan(fovY / 2);
  const range = far - near;
  return Float32Array.of(
    f / aspect,
    0,
    0,
    0,
    0,
    f,
    0,
    0,
    0,
    0,
    near / range,
    -1,
    0,
    0,
    (near * far) / range,
    0,
  );
}
