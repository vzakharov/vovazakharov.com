// Down by a track, in a tunnel or under a platform's edge: brick black with a
// century of brake dust, cables along it, ballast, and no lamp but what a
// station lets out. The bulbs on the walls are lights of the stage's.

import package::cube::entities::theme::kit::lib::core::{CEILING, FLOOR, GLASS, Material, OWNED, ROOM, Surf, TRIM, WALL, embossed, glowing, matte, polished, spaced};
import package::cube::entities::theme::kit::lib::finish::{band, damp};
import package::cube::entities::theme::kit::lib::light::{Lamps, roomLight};
import package::cube::entities::theme::kit::lib::stuff::stuff;
import package::cube::entities::theme::leisure::shape::lib::shape::slabs;
import package::cube::entities::theme::station::config::puddles::waterOn;
import package::gpu::shared::shader::hash::{fbm, valueNoise, worley};

/// How far down the bed is, in metres.
const DEEP = 1.0;

/// The tunnel's brick in its lime, as `slabs` tells it.
fn bricks(uv: vec2f, salt: u32) -> vec2f {
  return slabs(uv, vec2f(0.24, 0.078), 0.011, salt, 0.5);
}

/// Brick in lime, sooted from the crown down and damp at the foot, an iron rib
/// every half a room, and four cables slung along it over a walker's head.
fn sooted(s: Surf) -> Material {
  let h = s.p.y;
  let brick = bricks(s.uv, 330u);
  let burnt = mix(vec3f(0.17, 0.085, 0.055), vec3f(0.1, 0.07, 0.055), brick.y);
  let face = burnt * (0.7 + 0.5 * valueNoise(s.uv * 60.0, 331u));
  var colour = mix(vec3f(0.12, 0.11, 0.095), face, brick.x);
  let soot = fbm(vec2f(s.uv.x * 0.7, h * 1.6), 332u, 4);
  colour *= mix(1.1, 0.4, smoothstep(0.25, 0.75, soot));
  let lime =
    smoothstep(0.62, 0.78, fbm(vec2f(s.uv.x * 2.6, h * 0.35), 333u, 4));
  colour = mix(colour, vec3f(0.3, 0.29, 0.25), 0.35 * lime);
  let wet = 1.0 - smoothstep(-DEEP, -DEEP + 0.5, h - 0.25 * soot);
  colour *= 1.0 - 0.45 * wet;
  var gloss = 0.1 * brick.x + 0.45 * wet;
  var height = brick.x;
  let rib = band(spaced(s.uv.x, 0.5 * ROOM.x), 0.0, 0.14);
  let rivets =
    smoothstep(
      0.02,
      0.012,
      length(vec2f(abs(spaced(s.uv.x, 0.5 * ROOM.x)) - 0.045, spaced(h, 0.16))),
    );
  let rust = fbm(s.uv * 9.0, 334u, 3);
  let iron = mix(vec3f(0.05, 0.05, 0.05), vec3f(0.13, 0.05, 0.02), rust);
  colour = mix(colour, iron, rib);
  gloss = mix(gloss, 0.3, rib);
  height = mix(height, 4.0 + rivets, rib);
  // Each cable sags between the ribs, its own way.
  let along = spaced(s.uv.x, 0.5 * ROOM.x) / (0.25 * ROOM.x);
  let sag = 0.035 * (1.0 - along * along);
  var cable = 0.0;
  for (var nth = 0; nth < 4; nth++) {
    let slack = 1.0 + 0.5 * sin(f32(nth) * 2.3);
    let at = 1.5 + 0.08 * f32(nth) - sag * slack;
    let off = (h - at) / 0.02;
    cable = max(cable, sqrt(max(1.0 - off * off, 0.0)));
  }
  colour = mix(colour, vec3f(0.022, 0.02, 0.018), step(0.01, cable));
  gloss = mix(gloss, 0.35, step(0.01, cable));
  height = mix(height, 6.0 + 4.0 * cable, step(0.01, cable));
  return embossed(s, polished(colour, gloss), height, 0.005);
}

/// Broken stone, oiled and dusted with rust, water standing where it has sunk.
fn ballast(s: Surf) -> Material {
  let stone = worley(s.uv * 15.0, 335u);
  let small = worley(s.uv * 34.0, 336u);
  let shade = 0.45 + 0.75 * stone.y;
  let gap = smoothstep(0.02, 0.45, 1.0 - stone.x);
  let oil = fbm(s.uv * 0.8, 337u, 4);
  let dust = mix(vec3f(0.12, 0.11, 0.1), vec3f(0.12, 0.07, 0.045), oil);
  let pool = waterOn(s.uv);
  let colour = dust * shade * (0.4 + 0.6 * gap) * (0.8 + 0.3 * small.y);
  return
    embossed(
      s,
      polished(mix(colour, vec3f(0.012, 0.012, 0.011), pool), 0.7 * pool),
      (1.0 - pool) * (2.0 * (1.0 - stone.x) + 0.5 * small.y),
      0.014,
    );
}

/// The crown: the same brick laid flat, all but black.
fn crown(s: Surf) -> Material {
  let brick = bricks(s.uv, 339u);
  let soot = fbm(s.uv * 0.9, 340u, 4);
  let colour =
    mix(vec3f(0.05, 0.046, 0.04), vec3f(0.075, 0.05, 0.038), brick.x)
      * mix(1.3, 0.5, smoothstep(0.3, 0.7, soot))
      * (1.0 - 0.3 * damp(s));
  return embossed(s, matte(colour), brick.x, 0.004);
}

/// Cast concrete in its own paint, worn at the edges, oil run down it.
fn concrete(s: Surf) -> Material {
  let grain = valueNoise(s.uv * 120.0, 341u);
  let stain = fbm(s.uv * 3.0, 342u, 4);
  let colour = s.paint * (0.75 + 0.3 * grain) * (0.45 + 0.9 * stain);
  return embossed(s, polished(colour, 0.05), grain, 0.0015);
}

fn tunnelMaterial(s: Surf) -> Material {
  switch s.kind {
    case WALL: {
      return sooted(s);
    }
    case FLOOR, OWNED: {
      return ballast(s);
    }
    case CEILING: {
      return crown(s);
    }
    case TRIM: {
      if (any(s.paint > vec3f(0.0))) {
        return concrete(s);
      }
      return sooted(s);
    }
    case GLASS: {
      if (s.p.y > 2.0) {
        // A bulb in its cage: a dead one is painted darker than it can glow.
        return glowing(s.paint * 0.2, 9.0 * max(s.paint - 0.05, vec3f(0.0)));
      }
      return stuff(s);
    }
    default: {
      return stuff(s);
    }
  }
}

/// What a station's `lamps` let out into the dark. The corners are those of a
/// room a metre deeper, so its heights are drawn in to an ordinary one's.
fn tunnelLight(s: Surf, m: Material, lamps: Lamps) -> vec3f {
  var at = s;
  at.p.y = (s.p.y + DEEP) * ROOM.y / (ROOM.y + DEEP);
  var dim = lamps;
  dim.ambient = 0.3 * lamps.ambient;
  return roomLight(at, m, dim);
}
