// Generated from air-by-sun.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader/wgsl';

import { AIR_MEDIUM } from './air-medium';
import { AIR_SHELL } from './air-shell.shader.generated';

export const AIR_BY_SUN = wgsl(
  'nature/shared/air/air-by-sun',
  /* wgsl */ `
/// The height and the sun's cosine to up a unit place in such a table stands
/// for. The cosine is clamped because a driver free to fuse \`2x - 1\` lands
/// the last column a hair past 1, and the bakes take its sine.
fn bySunPlace(unit: vec2f) -> vec2f {
  let turned = clamp(2.0 * unit.x - 1.0, -1.0, 1.0);
  return vec2f(AIR_TOP * unit.y * unit.y, turned * abs(turned));
}

/// Such a table read at a height and a sun's cosine to up.
fn airBySun(
  table: texture_2d<f32>,
  bilinear: sampler,
  height: f32,
  sunCosine: f32,
) -> vec3f {
  let size = vec2f(textureDimensions(table));
  let spot =
    vec2f(
      amongTexels(0.5 + 0.5 * sign(sunCosine) * sqrt(abs(sunCosine)), size.x),
      amongTexels(sqrt(max(height, 0.0) / AIR_TOP), size.y),
    );
  return textureSampleLevel(table, bilinear, spot, 0.0).rgb / AIR_STORED;
}
`,
  AIR_MEDIUM,
  AIR_SHELL,
);
