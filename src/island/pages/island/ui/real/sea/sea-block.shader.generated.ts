// Generated from sea-block.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { SEA_TABLES } from '@/nature/shared/sea';

export const SEA_BLOCK = wgsl(
  'island/pages/island/ui/real/sea/sea-block',
  /* wgsl */ `
struct SeaBlock {
  /// The sky as the sky's layer draws it, linear radiance; w is what the sun
  /// lays on the level sea, per unit of its lamp.
  sky: vec4f,
  /// The eye's distance from the planet's centre, metres, and how far its
  /// square stands over the sea sphere's radius squared.
  eye: vec4f,
  /// East and north at the eye: the level plane the lobes' frames are
  /// carried from and the mesh is laid in. \`north.w\` is the bearing of the
  /// mesh's middle spoke, from east toward north, and \`east.w\` the angle its
  /// spokes fan over.
  east: vec4f,
  north: vec4f,
  /// Where the eye lies on each cascade's tile along each of the planet's
  /// axes: its place modulo the cascade's side, metres.
  anchor: array<vec4f, CASCADES>,
}

@group(1) @binding(0) var<uniform> sea: SeaBlock;
@group(1) @binding(1) var waveSampler: sampler;
@group(1) @binding(2) var shiftMap: texture_2d_array<f32>;
@group(1) @binding(3) var slopeMap: texture_2d_array<f32>;
@group(1) @binding(4) var momentMap: texture_2d_array<f32>;
`,
  SEA_TABLES,
);
