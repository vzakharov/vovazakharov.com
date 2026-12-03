// Generated from daylight.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader/wgsl';

import { SUN_SHADOW } from '../world/sun-shadow.shader.generated';
import { SUN } from './sun';

export const DAYLIGHT = wgsl(
  'nature/shared/air/daylight',
  /* wgsl */ `
/// The light on a matte face at \`p\` in the world frame: the sun where the
/// world's shadows let it through, and the sky's fill, more of it the more of
/// the sky the face looks at.
fn daylight(p: vec3f, normal: vec3f) -> vec3f {
  let sun = SUN_LIGHT * max(dot(normal, SUN_DIR), 0.0) * sunShadow(p);
  return sun + SKY_FILL * (0.5 + 0.5 * normal.y);
}
`,
  SUN,
  SUN_SHADOW,
);
