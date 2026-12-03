// Generated from air-reach-bake.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader/wgsl';

import { AIR_DOME } from './air-dome.shader.generated';
import { AIR_MARCH } from './air-march.shader.generated';
import { AIR_SHELL } from './air-shell.shader.generated';

export const AIR_REACH_BAKE = wgsl(
  'nature/shared/air/air-reach-bake',
  /* wgsl */ `
@group(0) @binding(0) var<uniform> air: Air;
@group(0) @binding(1) var bilinear: sampler;
@group(0) @binding(2) var through: texture_2d<f32>;
@group(0) @binding(3) var many: texture_2d<f32>;
@group(0) @binding(4) var glowOut: texture_storage_3d<rgba16float, write>;
@group(0) @binding(5) var veilOut: texture_storage_3d<rgba16float, write>;

/// Slices walked between one stored distance and the next.
const REACH_SLICES = 2;

/// The most a 16-bit float holds.
const HALF_MOST = 65504.0;

/// \`glow\` over the \`share\` of the stretch it covers, as the table holds it.
/// A ray just over the horizon toward the sun gathers nearly all its glow in
/// the first few hundredths of a stretch that runs on to the air's top, which
/// is more per share than the format holds — and one texel past it is an
/// infinity every lookup beside it turns into no number at all.
fn glowStored(glow: vec3f, share: f32) -> vec4f {
  return vec4f(min(AIR_STORED * glow / share, vec3f(HALF_MOST)), 1.0);
}

@compute @workgroup_size(8, 8)
fn bakeReach(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(glowOut);
  let aim = domeRay(air.ground, air.height, id.xy, size.xy);
  let cosine = cos(aim.angle);
  let ray =
    AirRay(
      air.ground,
      air.height,
      cosine,
      air.lift,
      domeToSun(aim.angle, aim.turn, air.lift),
    );
  let span = airSpan(air.ground, air.height, cosine, aim.down);
  let edges = (i32(size.z) - 1) * REACH_SLICES;
  var lit = AirLit(vec3f(0.0), vec3f(0.0));
  var begin = span.x;
  for (var i = 1; i <= edges; i++) {
    let share = pow(f32(i) / f32(edges), air.bend);
    let to = mix(span.x, span.y, share);
    lit = litWith(lit, airSlice(through, many, bilinear, ray, begin, to));
    begin = to;
    // The nearest stored distance is the eye itself, where both are nothing:
    // it holds what the first slice says they grow by.
    if (i == 1) {
      textureStore(glowOut, vec3u(id.xy, 0u), glowStored(lit.glow, share));
      textureStore(veilOut, vec3u(id.xy, 0u), vec4f(lit.veil / share, 1.0));
    }
    if (i % REACH_SLICES == 0) {
      let at = vec3u(id.xy, u32(i / REACH_SLICES));
      textureStore(glowOut, at, glowStored(lit.glow, share));
      textureStore(veilOut, at, vec4f(lit.veil / share, 1.0));
    }
  }
}
`,
  AIR_DOME,
  AIR_MARCH,
  AIR_SHELL,
);
