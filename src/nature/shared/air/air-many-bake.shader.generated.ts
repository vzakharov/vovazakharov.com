// Generated from air-many-bake.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader/wgsl';

import { AIR_BY_SUN } from './air-by-sun.shader.generated';
import { AIR_MARCH } from './air-march.shader.generated';
import { AIR_MEDIUM } from './air-medium';
import { AIR_SHELL } from './air-shell.shader.generated';
import { AIR_THROUGH } from './air-through.shader.generated';

export const AIR_MANY_BAKE = wgsl(
  'nature/shared/air/air-many-bake',
  /* wgsl */ `
@group(0) @binding(0) var<uniform> air: Air;
@group(0) @binding(1) var bilinear: sampler;
@group(0) @binding(2) var through: texture_2d<f32>;
@group(0) @binding(3) var manyOut: texture_storage_2d<rgba16float, write>;

/// Directions tried from each place, along each of two axes of the sphere.
const MANY_SPOKES = 8;
const MANY_STEPS = 20;

@compute @workgroup_size(8, 8)
fn bakeMany(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(manyOut);
  let place = bySunPlace(vec2f(id.xy) / vec2f(size - 1u));
  let sunLevel = sqrt(max(1.0 - place.y * place.y, 0.0));
  var second = vec3f(0.0);
  var share = vec3f(0.0);
  for (var i = 0; i < MANY_SPOKES; i++) {
    let cosine = 1.0 - 2.0 * (f32(i) + 0.5) / f32(MANY_SPOKES);
    let level = sqrt(max(1.0 - cosine * cosine, 0.0));
    for (var j = 0; j < MANY_SPOKES; j++) {
      let turn = 2.0 * AIR_PI * (f32(j) + 0.5) / f32(MANY_SPOKES);
      let between = cosine * place.y + level * sunLevel * cos(turn);
      let ray = AirRay(air.ground, place.x, cosine, place.y, between);
      let down = meetsGround(air.ground, place.x, cosine);
      let span = airSpan(air.ground, place.x, cosine, down);
      var kept = vec3f(1.0);
      var begin = 0.0;
      for (var k = 1; k <= MANY_STEPS; k++) {
        let edge = f32(k) / f32(MANY_STEPS);
        let to = span.y * edge * edge;
        let spot = alongRay(ray, 0.5 * (begin + to));
        let mix = airMix(spot.height);
        let sent =
          kept * (mix.gas + mix.haze) * sliceYield(mix.fade, to - begin);
        let sun =
          airThrough(
            through,
            bilinear,
            air.ground,
            spot.height,
            spot.sunCosine,
          );
        second += sent * sun / (4.0 * AIR_PI);
        share += sent;
        kept *= exp(-mix.fade * (to - begin));
        begin = to;
      }
      if (down) {
        let landed = alongRay(ray, span.y);
        let sun =
          airThrough(through, bilinear, air.ground, 0.0, landed.sunCosine);
        second +=
          kept * sun * max(landed.sunCosine, 0.0) * AIR_GROUND_ALBEDO / AIR_PI;
      }
    }
  }
  let spokes = f32(MANY_SPOKES * MANY_SPOKES);
  let many = second / spokes / (1.0 - min(share / spokes, vec3f(0.95)));
  textureStore(manyOut, id.xy, vec4f(AIR_STORED * many, 1.0));
}
`,
  AIR_BY_SUN,
  AIR_MARCH,
  AIR_MEDIUM,
  AIR_SHELL,
  AIR_THROUGH,
);
