// Generated from restroom.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { HASH, wgsl } from '@/gpu/shared/shader';

import { CORE } from './core';
import { FINISH } from './finish.shader.generated';
import { LIGHT } from './light.shader.generated';
import { RESTROOM_TILES } from './restroom-tiles';
import { STUFF } from './stuff.shader.generated';

export const RESTROOM = wgsl(
  'cube/entities/theme/kit/lib/restroom',
  /* wgsl */ `
/// Courses of wall tile from floor to ceiling, and tiles along a wall.
const COURSES = 15.0;
const TILES_LONG = 32.0;
const COURSE = ROOM.y / COURSES;

/// The one course laid in the room's second colour, counted from the floor:
/// under whatever hangs at eye level.
const BAND = 7.0;

/// A square of the ceiling: a lamp panel is two of them.
const CEILING_SQUARE = 0.625;

fn restroomLamps(s: Surf) -> Lamps {
  return
    Lamps(
      s.power * vec3f(1.12, 1.24, 1.14),
      vec3f(0.018, 0.021, 0.019),
      2,
      vec2f(2.0 * CEILING_SQUARE - 0.06, CEILING_SQUARE - 0.06),
      select(0.22, 0.0, s.haunted),
    );
}

/// Square glazed tiles in grimy grout, one course a belt and the lowest a
/// skirting, each set a hair off true so the lamps catch it its own way.
fn restroomWall(s: Surf) -> Material {
  let at = vec2f(alongWall(s) * (COURSE * TILES_LONG / ROOM.x), s.p.y);
  let tile = tiling(at, COURSE, 0.005, s.seed ^ 0x701u);
  let q = repeated(at, vec2f(COURSE));
  let course = floor(s.p.y / COURSE);
  let word = cellHash(vec2i(floor(at / COURSE)), s.seed ^ 0x702u);
  let colours = tiledIn(schemeOf(s));
  let banded = course == BAND || course == 0.0;
  let glaze =
    select(colours.wall, colours.band, banded)
      * (0.9 + 0.13 * tile.y)
      * (0.95 + 0.07 * valueNoise(at * 21.0, 0x703u));

  // Dirt climbs from the floor and hangs in the joints of the damp corners.
  let low = 1.0 - smoothstep(0.0, 0.7, s.p.y);
  let mould =
    clamp(
      (0.35 + 0.8 * low) * 1.5 * fbm(at * 2.2, s.seed ^ 0x704u, 3),
      0.0,
      1.0,
    );
  let grout = mix(vec3f(0.34, 0.33, 0.3), vec3f(0.05, 0.05, 0.038), mould);
  let streak = damp(s) + 0.4 * low * smoothstep(0.5, 0.8, mould);
  let gone = step(0.997, unitOf(word));
  let mortar =
    vec3f(0.2, 0.185, 0.16) * (0.7 + 0.4 * valueNoise(at * 90.0, 0x705u));

  let face = mix(glaze, mortar, gone);
  let grimed =
    mix(face, face * vec3f(0.62, 0.52, 0.34), clamp(streak, 0.0, 1.0));
  let wall =
    polished(
      mix(grout, grimed, tile.x),
      0.8 * tile.x * (1.0 - gone) * (1.0 - 0.5 * streak),
    );
  let tilt = vec2f(unitOf(word ^ 0x11u), unitOf(word ^ 0x22u)) - 0.5;
  let pillow = 1.0 - 9.0 * dot(q, q) / COURSE;
  return
    embossed(
      s,
      wall,
      tile.x * (0.6 + 0.5 * pillow - 0.9 * gone) + 6.0 * dot(q, tilt) * tile.x,
      0.0035,
    );
}

/// Small unglazed tiles, speckled in three shades of one colour, wet here
/// and there and worn pale where people walk.
fn restroomFloor(s: Surf) -> Material {
  let size = 0.05;
  let tile = tiling(s.p.xz, size, 0.004, s.seed ^ 0x710u);
  let shade = 0.55 + 0.3 * floor(tile.y * 3.0) + 0.1 * fract(tile.y * 17.0);
  let grain = valueNoise(s.p.xz * 260.0, 0x711u);
  let dirt = fbm(s.p.xz * 1.4, s.seed ^ 0x712u, 4);
  let china = tiledIn(schemeOf(s)).floor * shade * (0.85 + 0.25 * grain);
  let grout = vec3f(0.1, 0.095, 0.08) * (0.4 + 0.9 * dirt);
  let wet = smoothstep(0.56, 0.7, fbm(s.p.xz * 0.9, s.seed ^ 0x713u, 3));
  let edge =
    1.0 - smoothstep(
      0.0,
      0.12,
      min(min(s.p.x, ROOM.x - s.p.x), min(s.p.z, ROOM.z - s.p.z)) - 0.06,
    );
  let albedo =
    mix(grout, china, tile.x)
      * (0.72 + 0.5 * dirt)
      * (1.0 - 0.35 * wet)
      * (1.0 - 0.45 * edge);
  let gloss = mix(0.42 * tile.x + 0.1, 0.93, wet);
  return
    embossed(s, polished(albedo, gloss), tile.x * (1.0 - 0.85 * wet), 0.0014);
}

/// Pinholed squares in a metal lattice, stained where something above has
/// leaked, two of them in each quarter a lamp.
fn restroomCeiling(s: Surf) -> Material {
  let at = s.p.xz + vec2f(0.0, 0.5 * CEILING_SQUARE);
  let square = tiling(at, CEILING_SQUARE, 0.024, s.seed ^ 0x720u);
  let hole = worley(s.p.xz * 42.0, 0x721u);
  let holes = 1.0 - smoothstep(0.12, 0.2, hole.x);
  let ring = fbm(s.p.xz * 1.1, s.seed ^ 0x722u, 4);
  let leak = smoothstep(0.6, 0.72, ring);
  let rim = leak * (1.0 - smoothstep(0.72, 0.78, ring));
  let board =
    vec3f(0.5, 0.5, 0.46)
      * (0.94 + 0.08 * square.y)
      * (1.0 - 0.4 * holes)
      * mix(vec3f(1.0), vec3f(0.72, 0.56, 0.34), 0.5 * leak + 0.5 * rim);
  let bar = vec3f(0.42, 0.43, 0.42);
  let lamp = lampGlow(s, restroomLamps(s));
  let ribs = 0.86 + 0.14 * cos(s.p.z * 310.0) * cos(s.p.x * 310.0);
  return
    embossed(
      s,
      glowing(mix(bar, board, square.x), lamp * ribs),
      -square.x - 0.3 * holes,
      0.004,
    );
}

/// A counter cast in the face's paint, chips of other stones ground flat in it.
fn restroomSlab(s: Surf) -> Material {
  let chip = worley(s.uv * 95.0, 0x730u);
  let small = worley(s.uv * 240.0, 0x731u);
  let pale = dot(s.paint, vec3f(0.33));
  let stones =
    mix(
      vec3f(0.6, 0.56, 0.48),
      vec3f(0.07, 0.065, 0.06),
      smoothstep(0.02, 0.2, pale),
    );
  let chips =
    (1.0 - smoothstep(0.24, 0.34, chip.x)) * step(0.45, chip.y) + 0.6
      * (1.0 - smoothstep(0.2, 0.36, small.x))
      * step(0.6, small.y);
  let stone = mix(stones, s.paint, 0.6 * chip.y);
  return polished(mix(s.paint, stone, 0.55 * clamp(chips, 0.0, 1.0)), 0.75);
}

/// Polished steel in place of glass, too worn to show more than which way is
/// up: the lamps, then the tiles across the room with their band, then the
/// floor, each running into the next and all of it sliding as the eye moves.
fn restroomMirror(s: Surf) -> Material {
  let lamps = restroomLamps(s);
  let ray = reflect(s.view, s.normal);
  let across =
    dot(abs(s.normal), select(s.p, ROOM - s.p, s.normal > vec3f(0.0)));
  let up = s.p.y + ray.y * across / max(abs(dot(ray, s.normal)), 0.2);
  let colours = tiledIn(schemeOf(s));
  let band = 1.0 - smoothstep(0.05, 0.24, abs(up - (BAND + 0.5) * COURSE));
  var shown = mix(colours.wall, colours.band, 0.8 * band);
  shown = mix(0.45 * colours.floor, shown, smoothstep(-0.25, 0.3, up));
  shown = mix(shown, vec3f(0.5, 0.51, 0.48), smoothstep(2.05, 2.55, up));
  let worn = fbm(s.uv * 3.1, s.seed ^ 0x740u, 4);
  let brushed = valueNoise(vec2f(s.uv.x * 5.0, s.uv.y * 420.0), 0x741u);
  let steel =
    vec3f(0.8, 0.84, 0.84)
      * (0.92 + 0.1 * brushed)
      * (1.0 - 0.5 * smoothstep(0.55, 0.75, worn));
  let level = lampsBeside(s, vec2i(0), lamps.stutter);
  let glare = 0.12 * panelsMirrored(s, s.normal, 0.22, lamps);
  return
    Material(
      0.12 * steel,
      steel * (shown * lamps.colour * (0.5 * level) + glare),
      0.4,
      vec3f(0.0),
    );
}

fn restroomMaterial(s: Surf) -> Material {
  switch s.kind {
    case WALL: {
      return restroomWall(s);
    }
    case TRIM: {
      // The pillars are tiled with the walls; what is painted is a counter.
      if (any(s.paint > vec3f(0.0))) {
        return restroomSlab(s);
      }
      return restroomWall(s);
    }
    case GLASS: {
      return restroomMirror(s);
    }
    case FLOOR, OWNED: {
      return restroomFloor(s);
    }
    case CEILING: {
      return restroomCeiling(s);
    }
    default: {
      return stuff(s);
    }
  }
}

fn restroomLight(s: Surf, m: Material) -> vec3f {
  return roomLight(s, m, restroomLamps(s));
}
`,
  CORE,
  FINISH,
  LIGHT,
  RESTROOM_TILES,
  STUFF,
  HASH,
);
