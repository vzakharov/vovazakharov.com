import type { Vec3, WithEye } from '@/gpu/shared/view';

import type { Gazing, Pose } from './pose';

/** `roll` is radians the head is tipped clockwise about its gaze. */
export type Tipped = { roll: number };

/** `jolt` is how far the head is thrown from where the body has it: east, up and south, in room sides. */
export type Jolted = { jolt: Vec3 };

/** An eye outside the cube: where it is in the world frame, in metres, and its gaze. */
export type Outside = Gazing & WithEye & Tipped;

/** Where an eye is: in a room of the cube, or outside it. */
export type Whereabouts = Pose | Outside;

export const isOutside = (at: Whereabouts): at is Outside => 'eye' in at;
