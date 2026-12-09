// Generated from shore-water.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader/wgsl';

export const SHORE_WATER = wgsl(
  'nature/shared/world/shore-water',
  /* wgsl */ `
/// The sea's slow surface at \`xz\` in the world frame, \`t\` seconds into the
/// hour: metres over the still sea, with the swell, its surf and the swash
/// and no wind wave.
fn seaLevel(xz: vec2f, t: f32) -> f32 {
  return 0.0;
}

/// What a wave's swash keeps at \`xz\`, about 1: the shore's cusps.
fn shoreCusp(xz: vec2f) -> f32 {
  return 1.0;
}
`,
);
