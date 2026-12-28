// Generated from land-bands.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { LAND_BEACH } from './land-beach.shader.generated';
import { LAND_CONSTANTS } from './land-constants';
import { LAND_GROUND } from './land-ground.shader.generated';
import { LAND_LOWLAND } from './land-lowland.shader.generated';
import { LAND_NOISE } from './land-noise.shader.generated';
import { LAND_UPLAND } from './land-upland.shader.generated';

export const LAND_BANDS = wgsl(
  'island/pages/island/real-painter/land/ui/land-bands',
  /* wgsl */ `
/// How steep ground reads as higher when a band is told, metres for a wall.
const STEEP_LIFT = 600.0;

/// A dry belt's upland against its lowland: the same bare ground, stonier.
const DRY_MOOR = 0.85;

/// How dark the sea keeps a rough shore's rock at the waterline, and the
/// height it has dried by, metres.
const WET_ROCK = 0.5;
const DRY_BY = 2.5;

struct LandBands {
  /// The ground's own colour, before the lamps.
  colour: vec3f,
  /// How much of it is bare dry sand the wind ripples, 0 none.
  rippled: f32,
  stone: f32,
  wet: f32,
}

/// \`ground\` with the height its bands are told by and their borders' noise.
fn bandedGround(told: LandGround) -> LandGround {
  var ground = told;
  let inland = smoothstep(SHORE_TOP, 150.0, ground.level);
  let borders =
    raggedBy(
      LandParts(0.0, 170.0, 110.0, 60.0, 26.0, 11.0, 4.0, 0.0, 0.0, 0.0),
    );
  ground.border = Ragged(borders.sum * inland, borders.lost * inland);
  // Low ground stays lowland however it leans: a dune's lee is no upland.
  ground.banded =
    ground.zone + ground.steep
      * STEEP_LIFT
      * smoothstep(120.0, 420.0, ground.zone);
  return ground;
}

/// What the land at \`told\` is made of.
fn landBands(told: LandGround) -> LandBands {
  let ground = bandedGround(told);
  let level = ground.level;
  let upland = edgeBy(ground.banded, UPLAND_FROM, UPLAND_TO, ground.border);
  let mountain =
    edgeBy(ground.banded, MOUNTAIN_FROM, MOUNTAIN_TO, ground.border);

  let belt = ground.belt;
  let wooded = woodedOf(ground);
  let low = lowlandOf(ground);
  let stone = rockOf(ground, upland, mountain);
  let snow = snowOf(ground);
  let beach = beachOf(ground, ground.sand * (1.0 - wooded.a * 0.85));

  let grown =
    mix(
      mix(
        mix(
          mix(low, mix(moorOf(ground).rgb, low * DRY_MOOR, belt.dry), upland),
          alpineOf(ground).rgb,
          mountain,
        ),
        wooded.rgb,
        wooded.a,
      ),
      stone.rgb,
      stone.a,
    ) * mottledBy(
      LandParts(0.08, 0.05, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0),
    );
  let snowed =
    mix(
      grown,
      LAND_SNOW * mottledBy(
        LandParts(0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.025, 0.0, 0.0, 0.0),
      ),
      snow,
    );
  // A rough shore is bare rock from the water up, wet and dark where the sea
  // reaches it, its upper edge broken; nothing grows on it and no sand lies.
  let shore =
    edgeBy(
      ground.rocky * (1.0 - smoothstep(3.0, 9.0, level)),
      0.3,
      0.5,
      raggedBy(LandParts(0.0, 0.0, 0.0, 0.0, 0.0, 0.2, 0.2, 0.1, 0.0, 0.0)),
    );
  let wet =
    1.0 - edgeBy(
      level,
      0.18,
      1.35,
      raggedBy(LandParts(0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.22, 0.19, 0.1, 0.035)),
    );
  return
    LandBands(
      mix(
        mix(
          ground.stops * mottledBy(
            LandParts(0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.09, 0.09, 0.14, 0.14),
          ),
          mix(snowed, beach.colour, beach.sand),
          smoothstep(0.5, 4.0, level),
        ),
        stone.rgb * mix(WET_ROCK, 1.0, smoothstep(0.2, DRY_BY, level)),
        shore,
      ) * (1.0 - wet * 0.32),
      beach.sand * beach.bare * smoothstep(1.5, 4.0, level) * (1.0 - shore),
      max(shore, stone.a * (1.0 - snow) * (1.0 - beach.sand)),
      wet,
    );
}
`,
  LAND_BEACH,
  LAND_CONSTANTS,
  LAND_GROUND,
  LAND_LOWLAND,
  LAND_NOISE,
  LAND_UPLAND,
);
