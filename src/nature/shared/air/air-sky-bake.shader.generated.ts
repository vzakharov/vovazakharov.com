// Generated from air-sky-bake.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader/wgsl';

import { AIR_DOME } from './air-dome.shader.generated';
import { AIR_MARCH } from './air-march.shader.generated';
import { AIR_SHELL } from './air-shell.shader.generated';

export const AIR_SKY_BAKE = wgsl(
  'nature/shared/air/air-sky-bake',
  /* wgsl */ `
@group(0) @binding(0) var<uniform> air: Air;
@group(0) @binding(1) var bilinear: sampler;
@group(0) @binding(2) var through: texture_2d<f32>;
@group(0) @binding(3) var many: texture_2d<f32>;
@group(0) @binding(4) var skyOut: texture_storage_2d<rgba16float, write>;

const SKY_STEPS = 64;

@compute @workgroup_size(8, 8)
fn bakeSky(@builtin(global_invocation_id) id: vec3u) {
  let aim = domeRay(air.ground, air.height, id.xy, textureDimensions(skyOut));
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
  let lit = airWalk(through, many, bilinear, ray, span, SKY_STEPS, air.bend);
  textureStore(skyOut, id.xy, vec4f(AIR_STORED * lit.glow, 1.0));
}
`,
  AIR_DOME,
  AIR_MARCH,
  AIR_SHELL,
);
