// Generated from clouds-block.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { CLOUDS_NUMBERS } from './clouds-numbers';

export const CLOUDS_BLOCK = wgsl(
  'island/pages/island/ui/real/clouds/clouds-block',
  /* wgsl */ `
struct CloudsBlock {
  /// Where the eye, drifted against the wind, lies on each period of
  /// \`CLOUDS_PERIODS\` along each of the planet's axes, metres: the noise at a
  /// point \`about\` the eye is read at \`(anchor + about) / period\`, so no
  /// float32 ever holds a place on the planet.
  anchor: array<vec4f, CLOUDS_ANCHORS>,
  /// The eye drifted against the wind, metres from the planet's centre: the
  /// heaps' scatter is read there, whose cells span kilometres a float32
  /// holds to a metre.
  drifted: vec4f,
}

@group(1) @binding(0) var<uniform> clouds: CloudsBlock;
@group(1) @binding(1) var cloudSampler: sampler;
@group(1) @binding(2) var shapeMap: texture_3d<f32>;
@group(1) @binding(3) var detailMap: texture_3d<f32>;
@group(1) @binding(4) var amountsMap: texture_cube<f32>;
@group(1) @binding(5) var layersMap: texture_cube<f32>;
`,
  CLOUDS_NUMBERS,
);
