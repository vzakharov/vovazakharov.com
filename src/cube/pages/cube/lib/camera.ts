import {
  lookAlong,
  multiply,
  perspective,
  type Seen,
  type Vec3,
} from '@/gpu/shared/view';

import { CUBE_METRES, yawToRoom } from '@/cube/shared/cube-boundary';
import { toCube, toWorld } from '@/cube/entities/island';
import type { Gazing, Outside } from '@/cube/entities/world';
import { FAR_METRES } from '@/cube/widgets/outdoors';

/** The eye's vertical field of view, in radians. */
export const FOV_Y = (70 * Math.PI) / 180;
/**
 * Clip planes in room sides of a whole person's floor: nearer than a hole's
 * side, and as far as the eye's sight reaches, which builds no room past
 * `FAR`. A smaller eye's shrink with it.
 */
const NEAR = 0.004;
export const FAR = 24;

/** How much a screen `aspect` wide per unit of height shows to each side, per unit ahead. */
export const halfAcrossOf = (aspect: number): number =>
  Math.tan(FOV_Y / 2) * aspect;

/** The field of view across a screen `aspect` wide per unit of height, in radians. */
export const acrossOf = (aspect: number): number =>
  2 * Math.atan(halfAcrossOf(aspect));

/** Where the eye looks: yaw from east towards south, pitch up. */
export function forward({ yaw, elevation: pitch }: Gazing): Vec3 {
  const flat = Math.cos(pitch);
  return [flat * Math.cos(yaw), Math.sin(pitch), flat * Math.sin(yaw)];
}

/**
 * The view-projection of an eye at `eye` in the frame the mesh was built in,
 * looking where `gaze` looks, onto a screen `aspect` wide per unit of height;
 * `unit` is a whole person's room side in that frame times the eye's scale.
 * `roll` is radians the head is tipped clockwise about its gaze, `far` the far
 * plane in the frame's units, where sight alone is too near, and `fov` the
 * vertical field of view, where it is not the eye's. Depth is reversed, which keeps its precision where a floor's slab meets the tops of
 * the walls beneath it, rooms away.
 */
export const viewProjection = (
  gaze: Gazing,
  eye: Vec3,
  aspect: number,
  unit: number,
  { roll = 0, far = FAR * unit, fov = FOV_Y } = {},
): Float32Array =>
  multiply(
    perspective(fov, aspect, NEAR * unit, far),
    lookAlong(eye, forward(gaze), roll),
  );

/** The far plane of a frame that shows the outside, in the cube frame's units. */
export const OUTSIDE_FAR = FAR_METRES / CUBE_METRES;

/** The world frame to the cube frame, as a matrix: `toCube` of the axes. */
const WORLD_TO_CUBE = ((): Float32Array => {
  const origin = toCube([0, 0, 0]);
  const axis = (along: Vec3): number[] =>
    toCube(along).map((value, i) => value - (origin[i] ?? 0));
  return Float32Array.of(
    ...axis([1, 0, 0]),
    0,
    ...axis([0, 1, 0]),
    0,
    ...axis([0, 0, 1]),
    0,
    ...origin,
    1,
  );
})();

/**
 * Where an eye outside the cube looks, in the cube frame: its yaw is the
 * world's, and the interior is turned in its shell.
 */
export const gazeInCube = ({ yaw, elevation }: Outside): Gazing => ({
  yaw: yawToRoom(yaw),
  elevation,
});

/**
 * `seen`, a view in the cube frame — floor 1's room sides — as the same view
 * of the world frame.
 */
export const seenInWorld = ({ viewProjection: matrix, eye }: Seen): Seen => ({
  viewProjection: multiply(matrix, WORLD_TO_CUBE),
  eye: toWorld(eye),
});

/**
 * What an eye outside the cube sees, in the world frame and reckoned in it
 * alone, so nothing outdoors depends on how the interior sits in its shell:
 * the same view `gazeInCube` and `toCube` give of the cube frame.
 */
export const seenOutside = (
  { eye, yaw, elevation, roll }: Outside,
  aspect: number,
): Seen => ({
  viewProjection: viewProjection({ yaw, elevation }, eye, aspect, CUBE_METRES, {
    roll,
    far: FAR_METRES,
  }),
  eye,
});
