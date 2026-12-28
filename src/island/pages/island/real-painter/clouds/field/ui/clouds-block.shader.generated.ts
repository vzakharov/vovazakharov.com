// Generated from clouds-block.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { CLOUDS_NUMBERS } from './clouds-numbers';

export const CLOUDS_BLOCK = wgsl(
  'island/pages/island/real-painter/clouds/field/ui/clouds-block',
  /* wgsl */ `
struct CloudsBlock {
  /// Where the eye lies on each period of \`CLOUDS_PERIODS\` along each axis,
  /// metres, so no float32 ever holds a place on the planet: \`w\` is 1 on an
  /// anchor the wind carries, which lies in the deck's frame and is read at
  /// \`(anchor + deckTurned(about)) / period\`, and 0 on one standing still,
  /// read at \`(anchor + about) / period\` along the planet's own axes. The
  /// crossed swell's lies in the deck's frame turned by \`CLOUDS_CROSS_TURN\`.
  anchor: array<vec4f, CLOUDS_ANCHORS>,
  /// The eye in the deck's frame, metres from the planet's centre: the
  /// heaps' scatter is read there, whose cells span kilometres a float32
  /// holds to a metre.
  drifted: vec4f,
  /// The cosine and sine of the angle the wind has turned the deck east
  /// about the pole: an angle wraps where a distance drifted would outgrow
  /// the float32 holding it.
  turn: vec4f,
}

@group(1) @binding(0) var<uniform> clouds: CloudsBlock;

/// The offset \`about\` the eye along the axes of the deck's frame.
fn deckTurned(about: vec3f) -> vec3f {
  let c = clouds.turn.x;
  let s = clouds.turn.y;
  return vec3f(c * about.x - s * about.z, about.y, s * about.x + c * about.z);
}

@group(1) @binding(1) var cloudSampler: sampler;
@group(1) @binding(2) var shapeMap: texture_3d<f32>;
@group(1) @binding(3) var detailMap: texture_3d<f32>;
@group(1) @binding(4) var amountsMap: texture_cube<f32>;
@group(1) @binding(5) var layersMap: texture_cube<f32>;
`,
  CLOUDS_NUMBERS,
);
