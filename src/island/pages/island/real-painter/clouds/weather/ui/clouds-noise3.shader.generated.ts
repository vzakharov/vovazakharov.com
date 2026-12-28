// Generated from clouds-noise3.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { HASH, wgsl } from '@/gpu/shared/shader';

export const CLOUDS_NOISE3 = wgsl(
  'island/pages/island/real-painter/clouds/weather/ui/clouds-noise3',
  /* wgsl */ `
/// Value noise over \`at\`, -1 to 1, a wave a unit.
fn noise3(at: vec3f, salt: u32) -> f32 {
  let cell = vec3i(floor(at));
  let f = fract(at);
  let u = f * f * (3.0 - 2.0 * f);
  var corners: array<f32, 8>;
  for (var i = 0; i < 8; i++) {
    let o = vec3i(i & 1, (i >> 1) & 1, (i >> 2) & 1);
    corners[i] = unitOf(pointHash(cell + o, salt));
  }
  let x0 = mix(corners[0], corners[1], u.x);
  let x1 = mix(corners[2], corners[3], u.x);
  let x2 = mix(corners[4], corners[5], u.x);
  let x3 = mix(corners[6], corners[7], u.x);
  return 2.0 * mix(mix(x0, x1, u.y), mix(x2, x3, u.y), u.z) - 1.0;
}
`,
  HASH,
);
