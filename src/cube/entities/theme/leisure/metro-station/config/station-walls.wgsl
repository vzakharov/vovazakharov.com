// How a station's walls are lined: a pattern between a dark foot and a dark head,
// with a frieze over it.

import package::cube::entities::theme::station::config::station_parts::{Dyes, Look, dyesOf};
import package::cube::entities::theme::kit::lib::core::{Material, ROOM, Surf, alongWall, embossed, polished, spaced, uncut};
import package::cube::entities::theme::kit::lib::finish::band;
import package::cube::entities::theme::leisure::shape::lib::shape::{inside, slabs, stroke};
import package::gpu::shared::shader::hash::{cellHash, fbm, hashOf, unitOf};

/// Where a wall's middle ends and the band under its ceiling begins, in metres.
const HEAD = 2.02;

const TURN = 6.2832;

/// What a wall is faced in at a point: its colour, how polished it is, and how
/// far it stands out.
struct Facing {
  colour: vec3f,
  gloss: f32,
  height: f32,
}

/// Stone cut across its veins, in slabs.
fn marble(at: vec2f, colour: vec3f) -> Facing {
  let slab = slabs(at, vec2f(1.25, 0.91), 0.004, 350u, 0.0);
  let place = at + 7.0 * slab.y;
  let warp = fbm(place * 1.3, 351u, 4);
  let vein = abs(fbm(place * vec2f(1.1, 0.7) + 2.2 * warp, 352u, 5) - 0.5);
  let veined =
    mix(
      colour * 0.38,
      colour,
      smoothstep(0.0, 0.045, vein),
    ) * (0.72 + 0.5 * warp);
  return Facing(veined * mix(0.35, 1.0, slab.x), 0.8 * slab.x, slab.x);
}

/// The pattern over a wall's middle, `at` metres along it and up.
fn patterned(at: vec2f, look: Look, dyes: Dyes) -> Facing {
  switch look.pattern {
    case 0u: {
      // Oblong tiles, each course half a tile along.
      let tile = slabs(at, vec2f(0.2, 0.1), 0.004, 353u, 0.5);
      let glaze = dyes.wall * (0.86 + 0.18 * tile.y);
      return Facing(mix(0.25 * dyes.wall, glaze, tile.x), 0.6 * tile.x, tile.x);
    }
    case 1u: {
      // Mosaic, a bright wave running through it over and over.
      let size = 0.05;
      let tile = slabs(at, vec2f(size), 0.005, 354u, 0.0);
      let middle = (floor(at / size) + 0.5) * size;
      let crest =
        0.16 * sin(middle.x * TURN / 2.5) + 0.06 * sin(middle.x * TURN / 1.25);
      let wave = 1.0 - step(0.15, fract((middle.y - crest) / 0.5) * 0.5);
      let glass = mix(dyes.wall, dyes.bright, wave) * (0.72 + 0.4 * tile.y);
      return Facing(mix(0.3 * dyes.wall, glass, tile.x), 0.6 * tile.x, tile.x);
    }
    case 2u: {
      // Flutes, as of a column rolled out flat.
      let rise = abs(sin(at.x * 0.5 * TURN / 0.125));
      return Facing(mix(dyes.dark, dyes.wall, rise), 0.35 * rise, 4.0 * rise);
    }
    case 3u: {
      // Triangles, some of every other kind bright.
      let tile = at / 0.25;
      let cell = vec2i(floor(tile));
      let f = fract(tile);
      let isUpper = f.x + f.y >= 1.0;
      let isPlain = isUpper != (((cell.x + cell.y) & 1) == 0);
      let word = unitOf(cellHash(2 * cell + vec2i(i32(isUpper), 0), 355u));
      let rare =
        select(1.6 * dyes.dark + 0.1 * dyes.wall, dyes.bright, word < 0.25);
      let edge =
        min(
          min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)),
          abs(f.x + f.y - 1.0) * 0.7,
        );
      let joint = 1.0 - inside(0.25 * edge - 0.004);
      let face = select(rare, dyes.wall, isPlain) * (0.9 + 0.15 * word);
      return Facing(mix(0.5 * dyes.dark, face, joint), 0.55 * joint, joint);
    }
    case 4u: {
      // Scales, each row over the one above.
      let row = floor(at.y / 0.125);
      let side = fract(at.x / 0.25 + 0.5 * (row % 2.0)) - 0.5;
      let far = length(vec2f(2.0 * side, 1.0 - fract(at.y / 0.125)));
      let rise = clamp(1.15 - far, 0.0, 1.0);
      let scale = inside(0.125 * (far - 1.0));
      let face = mix(0.45 * dyes.wall, 1.1 * dyes.wall, rise);
      return
        Facing(
          mix(dyes.dark, face, scale),
          scale * (0.3 + 0.4 * rise),
          scale * (1.0 + 3.0 * rise),
        );
    }
    default: {
      return marble(at, dyes.wall);
    }
  }
}

/// How far out a rosette goes, in metres.
const ROSETTE = 0.42;

/// A rosette's colour `at` metres from its middle: petals of its station's own
/// number and twist, a ring through them and a boss.
fn rosette(at: vec2f, look: Look, dyes: Dyes) -> vec3f {
  let word =
    hashOf(look.pattern + 7u * look.paving, 31u * look.dyes + look.lamp);
  let petals = f32(4u + word % 9u);
  let twist = 0.6 * f32((word >> 8u) % 3u);
  let far = length(at);
  let wave = 0.5 + 0.5 * cos(petals * atan2(at.y, at.x) + 12.0 * twist * far);
  let petal = inside(far - ROSETTE * wave);
  let trim =
    max(
      max(stroke(far - 0.28, 0.04), inside(far - 0.07)),
      1.0 - inside(far - 0.39),
    );
  return mix(mix(dyes.dark, dyes.bright, petal), dyes.wall, trim);
}

/// What runs over the pattern by the look's frieze: rosettes at either end of
/// each wall, a row of lozenges under its head, or chequers along the head
/// itself. Lays nothing where the look has none.
fn friezed(s: Surf, under: Facing, look: Look, dyes: Dyes) -> Facing {
  let h = s.p.y;
  switch look.frieze {
    case 1u: {
      let along = alongWall(s);
      let isEnd = along < 0.25 * ROOM.x || along > 0.75 * ROOM.x;
      let at = vec2f(spaced(s.uv.x, 0.25 * ROOM.x), h - 1.45);
      let there =
        inside(length(at) - ROSETTE) * f32(isEnd) * uncut(s, 0.25 * ROOM.x);
      if (there <= 0.0) {
        return under;
      }
      return
        Facing(
          mix(under.colour, rosette(at, look, dyes), there),
          mix(under.gloss, 0.6, there),
          mix(under.height, 3.0, there),
        );
    }
    case 2u: {
      let strip = band(h, 1.84, 0.2);
      let at = vec2f(spaced(s.uv.x, 0.25), h - 1.84);
      let lozenge = inside((abs(at.x) + abs(at.y)) * 0.7071 - 0.055);
      let face = mix(dyes.dark, dyes.bright, lozenge);
      return
        Facing(
          mix(under.colour, face, strip),
          mix(under.gloss, 0.6, strip),
          mix(under.height, 2.0 + lozenge, strip),
        );
    }
    case 3u: {
      let cell = vec2i(floor(vec2f(s.uv.x, h - HEAD) / 0.0625));
      let isBright = ((cell.x + cell.y) & 1) == 0;
      let strip = band(h, HEAD + 0.0625, 0.125);
      return
        Facing(
          mix(under.colour, select(dyes.dark, dyes.bright, isBright), strip),
          mix(under.gloss, 0.5, strip),
          mix(under.height, 2.0, strip),
        );
    }
    default: {
      return under;
    }
  }
}

/// A wall: its pattern between a dark dado and a dark head, a bright line along
/// either, and a little of what brakes leave.
fn lined(s: Surf, look: Look) -> Material {
  let dyes = dyesOf(look);
  let h = s.p.y;
  var dado = 0.2;
  if (look.dado == 1u) {
    dado = 0.45;
  } else if (look.dado == 2u) {
    dado = 0.9;
  }
  var face = patterned(vec2f(s.uv.x, h), look, dyes);
  let border =
    max(
      1.0 - smoothstep(dado, dado + 0.004, h),
      smoothstep(HEAD, HEAD + 0.004, h),
    );
  let sheet = slabs(vec2f(s.uv.x, h), vec2f(0.625, 3.0), 0.003, 356u, 0.0);
  face.colour = mix(face.colour, dyes.dark * (0.5 + 0.5 * sheet.x), border);
  face.gloss = mix(face.gloss, 0.6, border);
  face.height = mix(face.height, 2.0 + sheet.x, border);
  face = friezed(s, face, look, dyes);
  let line = max(band(h, dado, 0.036), band(h, HEAD, 0.024));
  face.colour = mix(face.colour, dyes.bright, line);
  face.height = mix(face.height, 4.0, line);
  let soot = smoothstep(0.35, 0.8, fbm(vec2f(s.uv.x * 0.8, h * 0.4), 357u, 4));
  return
    embossed(
      s,
      polished(
        face.colour * (1.0 - 0.4 * soot),
        face.gloss * (1.0 - 0.5 * soot),
      ),
      face.height,
      0.004,
    );
}
