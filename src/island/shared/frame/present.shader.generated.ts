// Generated from present.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader/wgsl';

import { COVER } from './cover.shader.generated';

export const PRESENT = wgsl(
  'island/shared/frame/present',
  /* wgsl */ `
@group(0) @binding(0) var hdr: texture_2d<f32>;

/// The radiance the screen shows as white.
const WHITE = 1.0;

fn srgbOf(linear: vec3f) -> vec3f {
  let low = linear * 12.92;
  let high = 1.055 * pow(linear, vec3f(1.0 / 2.4)) - 0.055;
  return select(high, low, linear <= vec3f(0.0031308));
}

@vertex
fn presentVertex(
  @builtin(vertex_index) index: u32,
) -> @builtin(position) vec4f {
  return coverClip(index);
}

@fragment
fn presentFragment(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let radiance = textureLoad(hdr, vec2i(at.xy), 0).rgb;
  return vec4f(srgbOf(clamp(radiance / WHITE, vec3f(0.0), vec3f(1.0))), 1.0);
}
`,
  COVER,
);
