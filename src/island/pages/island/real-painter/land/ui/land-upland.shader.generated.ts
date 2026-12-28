// Generated from land-upland.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { LAND_CONSTANTS } from './land-constants';
import { LAND_GROUND } from './land-ground.shader.generated';
import { LAND_NOISE } from './land-noise.shader.generated';

export const LAND_UPLAND = wgsl(
  'island/pages/island/real-painter/land/ui/land-upland',
  /* wgsl */ `
/// How far from the eye snow slides off what is steep, and from where it lies
/// by height alone, metres.
const SLIDES_TO = 60000.0;
const LIES_FROM = 400000.0;

/// How much lower snow lies on ground leaning from the noon sun, metres for a
/// wall facing the pole.
const ASPECT_LIFT = 1100.0;

/// A subalpine moor: in \`rgb\` tussock in clumps a step across with heath dark
/// between them, tracts of sward where the ground keeps its damp, stony soil
/// where it leans; in \`a\` how much of it is clump.
fn moorOf(ground: LandGround) -> vec4f {
  let heathered =
    patchesOf(
      -0.15,
      0.35,
      LandParts(0.0, 0.35, 0.4, 0.3, 0.6, 0.5, 0.4, 0.2, 0.0, 0.0),
    );
  let sward =
    patchesOf(
      -0.1,
      0.45,
      LandParts(0.45, 0.4, 0.3, 0.2, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0),
    );
  // A narrow edge: a clump stands apart from the heath it grows through.
  let clump =
    edgeBy(
      0.0,
      -0.03,
      0.07,
      shapedBy(LandParts(0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.5, 0.55, 0.2)),
    );
  // Stone gathers in fans and patches on what leans, not along a level of
  // steepness.
  let stony =
    patchesOf(
      -0.1,
      0.3,
      LandParts(0.0, 0.0, 0.0, 0.0, 0.4, 0.5, 0.3, 0.1, 0.0, 0.0),
    ) * smoothstep(0.03, 0.14, ground.steep);
  // The moor's lower reaches keep the meadow's green in their turf.
  let growth =
    mix(
      mix(LAND_TUSSOCK, LAND_HEATH, heathered),
      LAND_TURF,
      max(sward * 0.55, (1.0 - smoothstep(320.0, 620.0, ground.zone)) * 0.7),
    );
  // Between the clumps the eye sees down to shaded heath and soil.
  let colour =
    mix(mix(growth * 0.5, growth * 1.12, clump), LAND_STONY, stony) * mottledBy(
      LandParts(0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.1, 0.08, 0.1, 0.06),
    );
  return vec4f(colour, clump);
}

/// The mountains' ground off the rock: in \`rgb\` the last turf on what lies
/// level, stony soil, and scree — loose stone the size of a hand — on what
/// leans under a face; in \`a\` how much of it is scree.
fn alpineOf(ground: LandGround) -> vec4f {
  let turfed =
    (1.0 - smoothstep(
      MOUNTAIN_TO,
      MOUNTAIN_TO + 250.0,
      ground.banded + ground.border.sum,
    )) * (1.0 - smoothstep(0.03, 0.09, ground.steep));
  let scree =
    smoothstep(0.05, 0.11, ground.steep + octaveValue(OCTAVE_SLOPE) * 0.02);
  // Stones a hand across, each one's edge told from the next.
  let stone =
    edgeBy(
      0.0,
      -0.06,
      0.06,
      shapedBy(LandParts(0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.6, 0.5)),
    );
  let stones =
    LAND_SCREE
      * mix(0.62, 1.08, stone)
      * mottledBy(
        LandParts(0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.1, 0.16, 0.26, 0.2),
      );
  let soil =
    mix(LAND_STONY, LAND_TURF, turfed) * mottledBy(
      LandParts(0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.08, 0.1, 0.1, 0.0),
    );
  return vec4f(mix(soil, stones, scree), scree);
}

/// Bare rock: in \`a\` where it shows — steep ground, in the \`mountain\`s ground
/// hardly steep at all, and outcrops through the \`upland\`'s turf — and in
/// \`rgb\` its colour, the mean of its beds.
fn rockOf(ground: LandGround, upland: f32, mountain: f32) -> vec4f {
  // A narrow edge: turf ends at a face's foot.
  let faces =
    smoothstep(
      mix(0.15, 0.06, mountain),
      mix(0.2, 0.095, mountain),
      ground.steep
        + octaveValue(OCTAVE_FIELD) * 0.02
        + octaveValue(OCTAVE_SLOPE) * 0.02
        + octaveValue(OCTAVE_PATCH) * 0.025
        + octaveValue(OCTAVE_STEP) * 0.015,
    );
  let outcrops =
    patchesOf(
      0.5,
      0.68,
      LandParts(0.0, 0.0, 0.0, 0.0, 0.35, 0.55, 0.4, 0.0, 0.0, 0.0),
    )
      * upland
      * smoothstep(0.015, 0.05, ground.steep);
  let colour =
    mix(LAND_ROCK_DARK, LAND_ROCK_LIGHT, 0.5) * mottledBy(
      LandParts(0.0, 0.0, 0.0, 0.0, 0.0, 0.06, 0.07, 0.05, 0.06, 0.05),
    );
  return
    vec4f(
      colour,
      max(faces, outcrops) * smoothstep(2.0, SHORE_TOP, ground.level),
    );
}

/// How much of the ground snow covers: over its line, the line lower on
/// ground that leans from the noon sun and ragged at every scale, slid off
/// faces steeper than some forty degrees — deeper snow holding on a little
/// more. From afar a face is narrower than a pixel and the snow lies by
/// height alone, so a range keeps its white spine from orbit.
fn snowOf(ground: LandGround) -> f32 {
  let near = 1.0 - smoothstep(SLIDES_TO, LIES_FROM, ground.away);
  let over =
    ground.level
      - SNOW_LINE * ground.belt.snowLine
      + ground.poleward * near * ASPECT_LIFT;
  // The short octaves are the small relief's own, taken backwards: its
  // hollows keep the snow its ribs shed, and the edge between is a step wide.
  let lying =
    edgeBy(
      over / 300.0,
      -0.012,
      0.012,
      raggedBy(
        LandParts(0.0, 0.35, 0.25, 0.25, -0.05, -0.05, -0.06, -0.04, 0.0, 0.0),
      ),
    );
  let sliding =
    edgeBy(
      ground.steep - smoothstep(0.0, 1400.0, over) * 0.07,
      0.175,
      0.2,
      raggedBy(LandParts(0.0, 0.0, 0.0, 0.0, 0.02, 0.02, 0.03, 0.02, 0.0, 0.0)),
    );
  return lying * (1.0 - sliding * near);
}
`,
  LAND_CONSTANTS,
  LAND_GROUND,
  LAND_NOISE,
);
