// Generated from cover.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader/wgsl';

export const COVER = wgsl(
  'island/shared/frame/cover',
  /* wgsl */ `
/// The clip position of corner \`index\` of the covering triangle, at the far
/// plane of a reverse-Z depth.
fn coverClip(index: u32) -> vec4f {
  let corner = vec2f(f32((index << 1u) & 2u), f32(index & 2u));
  return vec4f(corner * 2.0 - 1.0, 0.0, 1.0);
}
`,
);
