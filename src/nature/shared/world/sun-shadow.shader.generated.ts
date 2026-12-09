// Generated from sun-shadow.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader/wgsl';

export const SUN_SHADOW = wgsl(
  'nature/shared/world/sun-shadow',
  /* wgsl */ `
/// How much of the sun reaches \`p\` in the world frame: 1 in the sun, 0 in
/// the shadow of whatever the world stands in its way.
fn sunShadow(p: vec3f) -> f32 {
  return 1.0;
}
`,
);
