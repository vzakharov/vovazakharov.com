// Generated from sea-block.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { SEA_TABLES } from '@/nature/shared/sea';

export const SEA_BLOCK = wgsl(
  'island/pages/island/real-painter/sea/waves/ui/sea-block',
  /* wgsl */ `
struct SeaBlock {
  /// The eye's distance from the planet's centre, metres, and how far its
  /// square stands over the sea sphere's radius squared.
  eye: vec4f,
  /// East and north at the eye: the level plane the lobes' frames are
  /// carried from.
  east: vec4f,
  north: vec4f,
  /// Where the eye lies on each cascade's tile along each of the planet's
  /// axes: its place modulo the cascade's side, metres.
  anchor: array<vec4f, CASCADES>,
  /// Where the eye lies, in xy, on the swell's patch lattice along each of
  /// the planet's axes: its skewed place modulo the lattice's repeat.
  patchAnchor: array<vec4f, 3>,
}

@group(1) @binding(0) var<uniform> sea: SeaBlock;
@group(1) @binding(1) var waveSampler: sampler;
@group(1) @binding(2) var slopeMap: texture_2d_array<f32>;
@group(1) @binding(3) var momentMap: texture_2d_array<f32>;
`,
  SEA_TABLES,
);
