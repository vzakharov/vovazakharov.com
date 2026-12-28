// Generated from land-ground.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { LAND_BELT } from './land-belt.shader.generated';
import { LAND_NOISE } from './land-noise.shader.generated';

export const LAND_GROUND = wgsl(
  'island/pages/island/real-painter/land/ui/land-ground',
  /* wgsl */ `
struct LandGround {
  /// Its height, metres above the sea.
  level: f32,
  /// The climate belt it lies in.
  belt: Belt,
  /// The height its growth reads it as under that belt (\`zoneOf\`), metres.
  zone: f32,
  /// Its colour by height alone, kept at the waterline, where the sea's meets
  /// it.
  stops: vec3f,
  /// How far it leans off level, 0 flat and 1 a wall.
  steep: f32,
  /// The share of it under tree crowns, 0 bare to 1 closed canopy.
  cover: f32,
  /// How sandy it is, 0 none to 1 on the beach and the dune belt.
  sand: f32,
  /// How much it is a rough stretch's shore, 0 none to 1 on its first metres
  /// from the water and on a skerry.
  rocky: f32,
  /// How far it leans toward its hemisphere's pole, the sine of its slope
  /// that way: under 0 it faces the noon sun.
  poleward: f32,
  /// How far it lies from the eye, metres.
  away: f32,
  /// The filtered width of ground a pixel covers there, metres.
  footprint: f32,
  /// The height a band is told by: the ground's, steep ground reading higher.
  banded: f32,
  /// The noise the bands' borders are broken by, metres.
  border: Ragged,
}
`,
  LAND_BELT,
  LAND_NOISE,
);
