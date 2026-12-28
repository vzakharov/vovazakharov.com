// Generated from land-lowland.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { LAND_CONSTANTS } from './land-constants';
import { LAND_GROUND } from './land-ground.shader.generated';
import { LAND_NOISE } from './land-noise.shader.generated';

export const LAND_LOWLAND = wgsl(
  'island/pages/island/real-painter/land/ui/land-lowland',
  /* wgsl */ `
/// How much of its leaves' colour a canopy shows from over it, the rest lost
/// in its own shade.
const CANOPY_SHADE = 0.75;

/// How far from the eye the tile's own cover is read, and from where forest
/// is what a place expects alone, metres: a tile's cover changes with its
/// level, so past where its trees stand it would draw the tiles.
const COVER_TO = 1500.0;
const EXPECTED_FROM = 5000.0;

/// The height the forest starts thinning at toward the treeline, metres.
const THINNING_FROM = 450.0;

/// How dark the gaps between a canopy's crowns lie, and how bright a crown's
/// lit top, against its leaves' colour.
const CROWN_GAP = 0.4;
const CROWN_TOP = 1.25;

/// Open ground: sward in growth and gone to seed in tracts of every
/// size, rushes dark in its damp hollows, bare earth on banks too steep to
/// hold turf.
fn lowlandOf(ground: LandGround) -> vec3f {
  let dryness =
    patchesOf(
      -0.5,
      0.6,
      LandParts(0.4, 0.5, 0.0, 0.5, 0.45, 0.3, 0.0, 0.0, 0.0, 0.0),
    );
  let hollow =
    patchesOf(
      0.25,
      0.6,
      LandParts(0.0, 0.0, 0.0, 0.0, 0.5, 0.5, 0.25, 0.0, 0.0, 0.0),
    );
  // A meadow coarsens toward the moor's turf as it climbs.
  let meadow =
    mix(
      mix(mix(LAND_MEADOW, LAND_HAY, dryness * 0.55), LAND_RUSH, hollow * 0.6),
      LAND_TURF,
      smoothstep(120.0, 340.0, ground.zone) * 0.6,
    );
  // Keep the climate's own base colour. Grass yellows on dry rises and
  // stays green in the hollows. Treeless ice gets neither grass nor soil.
  let belt = ground.belt;
  let grows = belt.keeps * (1.0 - belt.temperate);
  let straw = mix(vec3f(0.76, 0.93, 0.85), vec3f(1.44, 1.04, 0.78), dryness);
  let tint =
    mix(vec3f(1.0), mix(straw, vec3f(0.47, 0.72, 0.62), hollow), grows);
  let sward =
    (meadow * belt.temperate + belt.ground * tint) * mottledBy(
      LandParts(0.05, 0.07, 0.08, 0.08, 0.11, 0.13, 0.17, 0.21, 0.24, 0.18),
    );
  let worn =
    patchesOf(
      0.32,
      0.56,
      LandParts(0.0, 0.0, 0.0, 0.0, 0.0, 0.12, 0.32, 0.46, 0.35, 0.26),
    );
  let bank =
    smoothstep(0.07, 0.16, ground.steep + octaveValue(OCTAVE_PATCH) * 0.02);
  return
    mix(
      sward,
      LAND_EARTH * mottledBy(
        LandParts(0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.1, 0.12, 0.0),
      ),
      max(bank, worn * (0.32 + dryness * 0.56)) * belt.keeps,
    );
}

/// Forest: in \`a\` the share of the ground under crowns — the tile's own near
/// the eye, its edge between two vertices broken by noise, and from afar what
/// the height and the country's own regions expect — and in \`rgb\` the canopy
/// from over it.
fn woodedOf(ground: LandGround) -> vec4f {
  // Patched at the sizes the trees are placed by, each at its weight, so
  // forest from afar is broken as it is near.
  let expected =
    patchesOf(
      -0.59,
      -0.03,
      LandParts(0.0, 1.0, 0.75, 0.5, 0.3, 0.0, 0.0, 0.0, 0.0, 0.0),
    ) * (1.0 - smoothstep(THINNING_FROM, TREELINE, ground.zone));
  let stands =
    mix(
      ground.cover,
      expected,
      smoothstep(COVER_TO, EXPECTED_FROM, ground.away),
    );
  // The belt thins the country's forest or closes it between its stands,
  // never past the tree line.
  let belt = ground.belt;
  // A beach parts a closed canopy only near the eye: from afar the sand a
  // coarse tile reads is wider than any beach.
  let near = 1.0 - smoothstep(COVER_TO, EXPECTED_FROM, ground.away);
  let forest =
    clamp(
      stands * belt.keeps + belt.closes
        * (1.0 - smoothstep(THINNING_FROM, TREELINE, ground.zone))
        * (1.0 - smoothstep(0.15, 0.8, ground.sand) * near),
      0.0,
      1.0,
    );
  let fringe =
    raggedBy(LandParts(0.0, 0.0, 0.0, 0.3, 0.3, 0.2, 0.12, 0.0, 0.0, 0.0));
  // The noise moves the edge only where the cover is partial, so no canopy
  // shows where no tree stands.
  let floorCover =
    smoothstep(
      FLOOR_COVER_FROM - fringe.lost * 0.4,
      FLOOR_COVER_TO + fringe.lost * 0.4,
      forest + fringe.sum * forest * (1.0 - forest) * 4.0,
    );
  // Crowns a few steps across, each one's lit top told from the gap beside it.
  let crown =
    edgeBy(
      0.0,
      -0.12,
      0.2,
      shapedBy(LandParts(0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.6, 0.3, 0.0, 0.0)),
    );
  // A forest's conifers go from few to all as it climbs.
  let canopy =
    (mix(
      LAND_BROADLEAF,
      LAND_CONIFER,
      smoothstep(250.0, 520.0, ground.zone) * 0.85 + 0.15,
    ) * belt.temperate + belt.canopy)
      * mottledBy(
        LandParts(0.0, 0.08, 0.1, 0.12, 0.14, 0.15, 0.0, 0.0, 0.0, 0.0),
      )
      * mix(CROWN_GAP, CROWN_TOP, crown)
      * CANOPY_SHADE;
  let litter =
    LAND_EARTH * mottledBy(
      LandParts(0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.25, 0.26, 0.36, 0.28),
    );
  // Part of the belt's closed cover can be open ground between trees.
  // Restrict leaf litter to stands the fine tile actually carries.
  let mulch = smoothstep(0.08, 0.65, ground.cover) * (1.0 - crown * 0.7);
  let floor = mix(canopy, litter, 0.67 * mulch);
  let crowns = smoothstep(80.0, COVER_TO, ground.away);
  return
    vec4f(
      mix(floor, canopy, crowns),
      mix(
        floorCover * mix(0.22, 1.0, ground.cover),
        max(floorCover, forest * 0.85),
        crowns,
      ),
    );
}
`,
  LAND_CONSTANTS,
  LAND_GROUND,
  LAND_NOISE,
);
