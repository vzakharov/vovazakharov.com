// Generated from land-belt.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { LAMPS } from '@/island/shared/frame';

export const LAND_BELT = wgsl(
  'island/pages/island/real-painter/land/ui/land-belt',
  /* wgsl */ `
/// The world's belts: an equal-angle grid, rows from the north pole and
/// columns east from the meridian through +X, three layers as
/// \`BeltTable\` lays them out.
@group(1) @binding(1) var belts: texture_2d_array<f32>;

/// The lowest share of the temperate tree line the bands stretch height by:
/// under it a place's bands stand at half the temperate heights and are
/// lifted instead.
const LOWEST_TREE_LINE = 0.5;
/// The height a place with no tree line reads as at the sea, metres: a moor.
const TREELESS_LIFT = 500.0;

struct Belt {
  /// The open ground of every belt but the temperate one, each by its share.
  ground: vec3f,
  /// The temperate belt's share, 0 to 1.
  temperate: f32,
  /// The other belts' canopies from over them, each by its share.
  canopy: vec3f,
  /// The share of the forest the country expects that the place keeps.
  keeps: f32,
  /// Its tree line and its snow line over the temperate belt's.
  treeLine: f32,
  snowLine: f32,
  /// The cover its belts add between the expected forest's stands.
  closes: f32,
  /// How dry its upland is, 0 a moor's heath to 1 its belts' bare ground.
  dry: f32,
}

/// Layer \`layer\` of the table between the four cells about row \`row\` and
/// column \`column\`: rows held at the poles, columns wrapping.
fn beltLayer(layer: i32, row: f32, column: f32) -> vec4f {
  let size = vec2i(textureDimensions(belts));
  let held = clamp(row, 0.0, f32(size.y - 1));
  let north = min(i32(held), max(size.y - 2, 0));
  let south = min(north + 1, size.y - 1);
  let west = i32(floor(column));
  let w = ((west % size.x) + size.x) % size.x;
  let e = (w + 1) % size.x;
  let across = column - floor(column);
  return
    mix(
      mix(
        textureLoad(belts, vec2i(w, north), layer, 0),
        textureLoad(belts, vec2i(e, north), layer, 0),
        across,
      ),
      mix(
        textureLoad(belts, vec2i(w, south), layer, 0),
        textureLoad(belts, vec2i(e, south), layer, 0),
        across,
      ),
      held - f32(north),
    );
}

/// The belt over \`zenith\`, the unit direction from the planet's centre.
fn beltOver(zenith: vec3f) -> Belt {
  let size = vec2f(textureDimensions(belts));
  let row = (0.5 - asin(clamp(zenith.y, -1.0, 1.0)) / PI) * size.y - 0.5;
  let column = atan2(-zenith.z, zenith.x) / (2.0 * PI) * size.x - 0.5;
  let open = beltLayer(0, row, column);
  let wooded = beltLayer(1, row, column);
  let lines = beltLayer(2, row, column);
  return
    Belt(
      open.rgb,
      open.a,
      wooded.rgb,
      wooded.a,
      lines.x,
      lines.y,
      lines.z,
      lines.w,
    );
}

/// The height the bands read ground \`level\` metres above the sea as, under
/// \`belt\`: the temperate belt's own where its tree line is that belt's,
/// higher where trees stop lower.
fn zoneOf(belt: Belt, level: f32) -> f32 {
  return
    level / max(belt.treeLine, LOWEST_TREE_LINE) + TREELESS_LIFT * (1.0 - min(
      belt.treeLine,
      1.0,
    ));
}
`,
  LAMPS,
);
