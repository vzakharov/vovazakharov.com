// Generated from lamps.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader/wgsl';

import { FRAME_BLOCK } from './frame-block';

export const LAMPS = wgsl(
  'island/shared/frame/lamps',
  /* wgsl */ `
const PI = 3.141592653589793;

/// The radiance a matte surface of \`albedo\` facing \`normal\` returns under the
/// frame's lamps, the sun and the moon each laying \`irradiance\` of their lamp
/// on a surface square to them.
fn matteUnderLamps(albedo: vec3f, normal: vec3f, irradiance: f32) -> vec3f {
  let sun = frame.sunLamp.rgb * max(dot(normal, frame.sun.xyz), 0.0);
  let moon = frame.moonLamp.rgb * max(dot(normal, frame.moon.xyz), 0.0);
  let fill =
    mix(
      frame.groundLamp.rgb,
      frame.skyLamp.rgb,
      0.5 + 0.5 * dot(normal, frame.zenith.xyz),
    );
  return albedo / PI * ((sun + moon) * irradiance + fill);
}
`,
  FRAME_BLOCK,
);
