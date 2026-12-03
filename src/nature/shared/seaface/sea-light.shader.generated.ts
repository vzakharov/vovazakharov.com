// Generated from sea-light.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader/wgsl';

import { SUN } from '../air/sun';
import { OUTDOOR_FRAME } from '../outdoors/outdoor-frame';
import { SKY } from '../sky/sky.shader.generated';
import { SEA_LOBES } from './sea-lobes.shader.generated';

export const SEA_LIGHT = wgsl(
  'nature/shared/seaface/sea-light',
  /* wgsl */ `
/// What a sea surface sends the eye by reflection.
struct Mirrored {
  /// The sky's light, already weighed by how much each facet reflects.
  sky: vec3f,
  /// The mean share reflected, so the rest is what enters the water.
  share: f32,
  /// The area the eye sees of a unit of sea, facets hidden by others left out.
  shown: f32,
}

/// The sky in waves of slope \`waves.slope\` ± \`waves.spread\`, seen along
/// \`toEye\`.
fn mirrored(waves: Waves, toEye: vec3f) -> Mirrored {
  let lod = skyLod(sqrt(waves.spread.x + waves.spread.y));
  let facets = facetsOf(waves, toEye);
  var out: Mirrored;
  var weight = 0.0;
  for (var i = 0; i < FACETS; i++) {
    let facet = facets[i];
    out.sky += facet.mirrors * skyRadiance(facet.bounce, lod);
    out.share += facet.mirrors;
    weight += facet.area;
  }
  out.shown = max(weight, 1e-4);
  out.sky /= out.shown;
  out.share /= out.shown;
  return out;
}

/// The sun's glitter off \`waves\` toward \`toEye\`, over the area \`shown\` of
/// sea the eye sees.
fn glitter(waves: Waves, toEye: vec3f, shown: f32) -> vec3f {
  return SUN_LIGHT * glint(waves, toEye, frame.sun.xyz, shown);
}
`,
  OUTDOOR_FRAME,
  SKY,
  SUN,
  SEA_LOBES,
);
