// Generated from ground-shape.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader/wgsl';

export const GROUND_SHAPE = wgsl(
  'nature/shared/world/ground-shape',
  /* wgsl */ `
/// The ground at \`xz\` in the world frame, metres over the still sea: negative
/// is a bed under water.
fn groundHeight(xz: vec2f) -> f32 {
  return -1000.0;
}

/// The ground's rise per metre at \`xz\`, along x and z, read wide enough to
/// say which way a shore faces.
fn groundRise(xz: vec2f) -> vec2f {
  return vec2f(0.0);
}
`,
);
