// Generated from underwater.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

export const UNDERWATER = wgsl(
  'island/pages/island/real-painter/land/ui/underwater',
  /* wgsl */ `
/// \`colour\`, the radiance leaving ground \`depth\` metres under the sea's level
/// at \`about\` the eye in metres, as it leaves the water over it.
fn underwater(colour: vec3f, depth: f32, about: vec3f) -> vec3f {
  return colour;
}
`,
);
