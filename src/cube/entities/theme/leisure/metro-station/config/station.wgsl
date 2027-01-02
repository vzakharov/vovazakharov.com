// What a station is lined with. Every part of it is picked by its look, which
// all its rooms' flags hold, so that it is one place from end to end and like no
// other for a long way round.

import package::cube::entities::theme::station::config::station_parts::{Dyes, Look, dyesOf, lookBy};
import super::station_walls::{lined, marble};
import package::cube::entities::theme::kit::lib::core::{CEILING, FLOOR, Material, OWNED, ROOM, Surf, TRIM, WALL, embossed, glowing, lookOf, polished, repeated};
import package::cube::entities::theme::kit::lib::finish::band;
import package::cube::entities::theme::kit::lib::light::{GLARE, Lamps, lampGlow, lampLevel};
import package::cube::entities::theme::kit::lib::stuff::stuff;
import package::cube::entities::theme::leisure::shape::lib::shape::{inside, slabs, stroke};
import package::gpu::shared::shader::hash::{fbm, hashOf, valueNoise, worley};

/// The light a look's lamps give: a tube's, a cold one or a bulb's.
fn shadeOfLamps(look: Look) -> vec3f {
  switch look.light {
    case 0u: {
      return vec3f(1.25, 1.42, 1.15);
    }
    case 1u: {
      return vec3f(1.1, 1.38, 1.5);
    }
    default: {
      return vec3f(1.45, 0.98, 0.52);
    }
  }
}

/// A station's lamps. Each kind is counted as the panel that gives off as much
/// as it does, whatever shape the ceiling draws it in.
fn stationLamps(s: Surf) -> Lamps {
  let look = lookBy(lookOf(s));
  let colour = shadeOfLamps(look);
  let ambient = 0.016 * colour;
  switch look.lamp {
    case 0u: {
      return Lamps(colour, ambient, 2, vec2f(1.5, 0.12), 0.1);
    }
    case 1u: {
      return Lamps(colour, ambient, 2, vec2f(0.5 * ROOM.x, 0.07), 0.0);
    }
    case 2u: {
      return Lamps(colour, ambient, 2, vec2f(0.48), 0.04);
    }
    case 3u: {
      return Lamps(colour, ambient, 2, vec2f(0.53), 0.04);
    }
    default: {
      return Lamps(colour, ambient, 2, vec2f(0.42), 0.02);
    }
  }
}

/// The edge of a platform: its coping, and the studded strip to stand behind.
fn edging(s: Surf) -> Material {
  let isStrip = s.paint.z < 0.5 * s.paint.x;
  let stud = smoothstep(0.02, 0.008, length(repeated(s.uv, vec2f(0.05))));
  let worn = 0.6 + 0.5 * fbm(s.uv * vec2f(0.9), 358u, 4);
  let speck = worley(s.uv * 150.0, 359u);
  let grain = select(0.75 + 0.4 * speck.x, 0.8 + 0.25 * stud, isStrip);
  return
    embossed(
      s,
      polished(s.paint * worn * grain, 0.08),
      select(0.0, 2.0 * stud, isStrip),
      0.002,
    );
}

/// A floor in slabs: two colours by turns, one grey, a pale line every few, or
/// large ones.
fn paved(s: Surf, look: Look) -> Material {
  if (any(s.paint > vec3f(0.0))) {
    return edging(s);
  }
  let dyes = dyesOf(look);
  let grey = vec3f(0.3, 0.29, 0.27);
  let size =
    select(select(0.625, 0.3125, look.paving == 2u), 1.25, look.paving == 3u);
  let slab = slabs(s.uv, vec2f(size), 0.004, 360u, 0.0);
  let cell = vec2i(floor(s.uv / size));
  var colour = grey;
  if (look.paving == 0u) {
    colour = select(grey, 1.4 * dyes.dark + 0.02, ((cell.x + cell.y) & 1) == 0);
  } else if (look.paving == 2u) {
    colour =
      select(grey, 0.5 * dyes.wall + 0.13, any((cell & vec2i(7)) == vec2i(0)));
  } else if (look.paving == 3u) {
    colour = 0.6 * grey;
  }
  let speck = worley(s.uv * 130.0, 361u);
  let trodden = fbm(s.uv * 0.6, 362u, 4);
  colour *=
    (0.85 + 0.2 * slab.y) * (0.8 + 0.3 * speck.x) * (0.75 + 0.4 * trodden);
  return
    embossed(
      s,
      polished(
        colour * mix(0.4, 1.0, slab.x),
        (0.32 - 0.25 * trodden) * slab.x,
      ),
      slab.x,
      0.0015,
    );
}

/// Where a lamp of a look is, 0 to 1, and what holds it, `at` metres from its
/// middle. None reaches farther than 0.65 m north or south: the stations'
/// cameras hang between the rows, as `camera.ts` of the world's metro has it.
fn lampShape(at: vec2f, look: Look) -> vec2f {
  let far = length(at);
  switch look.lamp {
    case 0u: {
      let edge = abs(at) - vec2f(0.75, 0.06);
      return vec2f(0.0, inside(max(edge.x, edge.y) - 0.035));
    }
    case 1u: {
      return vec2f(0.0, inside(abs(at.y) - 0.07));
    }
    case 2u: {
      return vec2f(inside(far - 0.27), inside(far - 0.34));
    }
    case 3u: {
      return vec2f(stroke(far - 0.505, 0.09), stroke(far - 0.505, 0.15));
    }
    default: {
      let edge = abs(at) - vec2f(0.95, 0.65);
      let pane = repeated(at + vec2f(0.0, 0.15), vec2f(0.3));
      let lead = max(abs(pane.x), abs(pane.y)) - 0.138;
      let frame = max(edge.x, edge.y);
      return vec2f(inside(max(frame + 0.05, lead)), inside(frame));
    }
  }
}

/// The colour of a pane of a lit ceiling's glass: the same on both halves of a
/// panel, either way, so that it is a pattern.
fn paneTint(at: vec2f, look: Look, dyes: Dyes) -> vec3f {
  let cell = vec2u(floor(abs(vec2f(at.x, at.y)) / 0.3 + vec2f(0.0, 0.5)));
  let word =
    hashOf(
      cell.x + 8u * cell.y,
      look.pattern + 7u * look.dyes + 63u * look.paving,
    );
  switch word % 4u {
    case 0u: {
      return dyes.wall;
    }
    case 1u: {
      return dyes.bright;
    }
    case 2u: {
      return 4.0 * dyes.dark;
    }
    default: {
      return vec3f(0.8);
    }
  }
}

/// A ceiling, and the lamps in it.
fn ceiled(s: Surf, look: Look) -> Material {
  let dyes = dyesOf(look);
  let lamps = stationLamps(s);
  var colour = vec3f(0.5, 0.48, 0.42);
  if (look.soffit == 1u) {
    colour = 0.6 * dyes.wall + 0.05;
  } else if (look.soffit == 2u) {
    colour = 1.5 * dyes.dark + 0.02;
  }
  colour *=
    0.7
      + 0.35 * fbm(s.uv * 0.7, 363u, 4)
      + 0.06 * valueNoise(s.uv * 55.0, 364u);
  let at = repeated(s.p.xz, vec2f(0.5 * ROOM.x));
  let shape = lampShape(at, look);
  let holder =
    select(0.3 * dyes.bright, vec3f(0.03), look.lamp < 2u || look.lamp == 4u);
  var glow = lampGlow(s, lamps);
  if (look.lamp >= 2u) {
    let level = lampLevel(s, vec2i(0), lamps.stutter);
    var tint = vec3f(0.55);
    if (look.lamp == 4u) {
      tint = 0.16 * paneTint(at, look, dyes);
    }
    glow = lamps.colour * tint * (GLARE * shape.x * level);
  }
  return
    embossed(
      s,
      glowing(mix(colour, holder, shape.y), glow),
      3.0 * shape.y,
      0.008,
    );
}

/// A column, by its kind: a pier in the wall's own stone, a plain post, one
/// that opens toward the ceiling, and cast iron with a pale head.
fn columned(s: Surf, look: Look) -> Material {
  let dyes = dyesOf(look);
  let h = s.p.y;
  let pale = 0.6 * dyes.wall + 0.05;
  if (look.column == 3u) {
    let head = smoothstep(1.8, 1.804, h);
    let rivet =
      smoothstep(
        0.016,
        0.01,
        length(repeated(vec2f(s.uv.x, h), vec2f(0.08, 0.3))),
      );
    let iron = mix(dyes.dark, 0.5 * dyes.wall + 0.13, head);
    return embossed(s, polished(iron, 0.5), rivet + band(h, 1.8, 0.06), 0.006);
  }
  if (look.column == 2u) {
    let grain = fbm(vec2f(s.uv.x, h) * 6.0, 365u, 4);
    return polished(pale * (0.8 + 0.35 * grain), 0.25);
  }
  let stone = marble(vec2f(s.uv.x, h), pale);
  let isPier = look.column == 0u;
  let ring =
    max(
      band(h, select(0.15, 0.24, isPier), 0.05),
      band(h, select(1.98, 2.06, isPier), 0.07),
    );
  return
    embossed(
      s,
      polished(
        mix(stone.colour, dyes.bright, ring),
        mix(stone.gloss, 0.5, ring),
      ),
      3.0 * ring,
      0.004,
    );
}

fn stationMaterial(s: Surf) -> Material {
  let look = lookBy(lookOf(s));
  switch s.kind {
    case WALL: {
      return lined(s, look);
    }
    case FLOOR, OWNED: {
      return paved(s, look);
    }
    case CEILING: {
      return ceiled(s, look);
    }
    case TRIM: {
      return columned(s, look);
    }
    default: {
      return stuff(s);
    }
  }
}
