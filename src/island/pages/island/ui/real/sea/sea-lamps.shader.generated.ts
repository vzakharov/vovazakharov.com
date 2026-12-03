// Generated from sea-lamps.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { FRAME_BLOCK } from '@/island/shared/frame';

import { SEA_BLOCK } from './sea-block.shader.generated';

export const SEA_LAMPS = wgsl(
  'island/pages/island/ui/real/sea/sea-lamps',
  /* wgsl */ `
const PI = 3.141592653589793;

/// What a white matte face square to the sun shows.
fn seaSunLight() -> vec3f {
  return frame.sunLamp.rgb * sea.sky.w / PI;
}

/// What a white matte face square to the moon shows.
fn seaMoonLight() -> vec3f {
  return frame.moonLamp.rgb * sea.sky.w / PI;
}

/// What a white matte face under the open sky shows of the sky alone.
fn seaSkyFill() -> vec3f {
  return frame.skyLamp.rgb / PI;
}

/// The sky's radiance along \`way\`, blurred over a lobe \`deviation\` of slope
/// wide.
fn seaSky(way: vec3f, deviation: f32) -> vec3f {
  return sea.sky.rgb;
}
`,
  FRAME_BLOCK,
  SEA_BLOCK,
);
