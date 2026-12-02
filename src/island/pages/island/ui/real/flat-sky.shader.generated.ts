// Generated from flat-sky.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { COVER } from '@/island/shared/frame';

export const FLAT_SKY = wgsl(
  'island/pages/island/ui/real/flat-sky',
  /* wgsl */ `
struct FlatSky {
  /// The sky's colour, linear radiance.
  colour: vec4f,
}

@group(1) @binding(0) var<uniform> flatSky: FlatSky;

@vertex
fn flatSkyVertex(
  @builtin(vertex_index) index: u32,
) -> @builtin(position) vec4f {
  return coverClip(index);
}

@fragment
fn flatSkyFragment() -> @location(0) vec4f {
  return vec4f(flatSky.colour.rgb, 1.0);
}
`,
  COVER,
);
