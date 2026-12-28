// Generated from land-beach.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { LAND_CONSTANTS } from './land-constants';
import { LAND_GROUND } from './land-ground.shader.generated';
import { LAND_NOISE } from './land-noise.shader.generated';

export const LAND_BEACH = wgsl(
  'island/pages/island/real-painter/land/ui/land-beach',
  /* wgsl */ `
/// Where the last storm left its wrack, metres above the sea, and half the
/// line's width.
const WRACK_AT = 2.6;
const WRACK_WIDTH = 0.3;

/// The height under which sand is beach, wet from the sea, and over which it
/// stands as dune, metres.
const BEACH_TOP = 8.0;

struct Beach {
  /// The waterline's own colour drying paler up the beach, a line of wrack,
  /// marram in tufts where the sand thins.
  colour: vec3f,
  /// How much of the ground is sand's and no band's.
  sand: f32,
  /// How much of that the wind keeps bare.
  bare: f32,
}

/// The sand, drawn wherever \`sandiness\` — 0…1 — says sand lies, whatever the
/// height and however steep.
fn beachOf(ground: LandGround, sandiness: f32) -> Beach {
  let level = ground.level;
  let dry = smoothstep(1.5, 5.0, level + octaveValue(OCTAVE_PATCH) * 0.6);
  let wrack =
    (1.0 - smoothstep(
      0.0,
      WRACK_WIDTH,
      abs(
        level
          + octaveValue(OCTAVE_PATCH) * 0.5
          + octaveValue(OCTAVE_STEP) * 0.2
          - WRACK_AT,
      ),
    )) * patchesOf(
      -0.05,
      0.3,
      LandParts(0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.5, 0.6, 0.0),
    );
  let thinning =
    raggedBy(LandParts(0.0, 0.0, 0.0, 0.12, 0.14, 0.12, 0.1, 0.0, 0.0, 0.0));
  let sand = edgeBy(sandiness, 0.12, 0.4, thinning);
  // Marram: none on the open beach, tufts a step across thickening to a
  // sward as the sand gives out.
  let grown =
    (1.0 - edgeBy(sandiness, 0.45, 0.95, thinning)) * smoothstep(
      BEACH_TOP - 3.0,
      BEACH_TOP + 3.0,
      level,
    );
  let tufts =
    edgeBy(
      grown * 1.1 - 0.55,
      -0.1,
      0.1,
      raggedBy(LandParts(0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.25, 0.4, 0.25, 0.0)),
    );
  let grains =
    mix(
      mix(ground.stops, LAND_SAND_DRY, dry * 0.7),
      LAND_SAND_DRY,
      (smoothstep(BEACH_TOP, SHORE_TOP, level) * 0.3 + 0.7) * smoothstep(
        BEACH_TOP - 4.0,
        BEACH_TOP + 4.0,
        level,
      ),
    ) * mottledBy(
      LandParts(0.0, 0.0, 0.0, 0.04, 0.06, 0.05, 0.03, 0.03, 0.04, 0.05),
    );
  let marram =
    LAND_MARRAM * mottledBy(
      LandParts(0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.1, 0.14, 0.18, 0.1),
    );
  return
    Beach(
      mix(mix(grains, LAND_WRACK, wrack * 0.75), marram, tufts * 0.85),
      sand,
      1.0 - tufts,
    );
}
`,
  LAND_CONSTANTS,
  LAND_GROUND,
  LAND_NOISE,
);
