import { wgsl } from '@/gpu/shared/shader';

import type { OutdoorFrame } from '@/nature/shared/outdoors';

import type { Laddered } from '@/cube/entities/island';

/** One frame of the outside as the cube shows it: the frame, and its ladder. */
export type CubeFrame = OutdoorFrame & Laddered;

/** The floats of the `CubeState` block. */
export const CUBE_STATE_FLOATS = 4;

/** What of the cube a frame shows, as the uniform buffer holds it. */
export const packCubeState = ({
  ladderGone,
}: Laddered): Float32Array<ArrayBuffer> =>
  new Float32Array([ladderGone === true ? 0 : 1, 0, 0, 0]);

/**
 * `struct CubeState` and `cubeState`, the block bound at group 0, binding 1,
 * beside the outdoors' own frame.
 */
export const CUBE_STATE = wgsl(
  'outside/cube-state',
  /* wgsl */ `
struct CubeState {
  /// x is 1 while the ladder stands at the doorway, 0 once it is gone.
  ladder: vec4f,
};

@group(0) @binding(1) var<uniform> cubeState: CubeState;
`,
);
