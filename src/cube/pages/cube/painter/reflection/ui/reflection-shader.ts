import { COVER } from '@/gpu/shared/frame';
import { assemble } from '@/gpu/shared/shader';

import { REFLECTION_PASS } from './reflection-pass.shader.generated';

/** How many levels the scene is kept at, each half the last, for blur. */
export const BLUR_LEVELS = 6;

/** Floats of `View` below: two matrices, two vectors and a `Flood`. */
export const VIEW_FLOATS = 16 + 16 + 4 + 4 + 12;

/** The frame's mirrors filled in from the scene's own light and depth. */
export const REFLECTION_SHADER = assemble([REFLECTION_PASS, COVER]);
