import type { Sized, Timed } from '@/kernel/shared/typings';

import type { Vec3 } from './vec3';

/** Something seen from a point: `eye`, in the frame the thing names. */
export type WithEye = { eye: Vec3 };

/** Where a scene is seen from, in the frame its `eye` is in. */
export type Seen = WithEye & {
  /** That frame to clip space, column-major. */
  viewProjection: Float32Array;
};

/**
 * An instant as everything timed outdoors reads it: which hour since the
 * epoch, and the seconds into it. What happens where is a function of the
 * place and this, so two viewers of one place see one thing at one moment.
 * The hour keeps the seconds small enough for a shader's float32 to count
 * frames by.
 */
export type Clock = Timed & { hour: number };

/** A scene seen from somewhere at an instant. */
export type SeenAt = Clock & Seen;

/** A scene seen from somewhere at an instant, onto a screen of a size. */
export type SeenOnScreen = SeenAt & Sized;
