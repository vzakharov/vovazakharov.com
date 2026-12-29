// `hallway.ts` adds this floor's light and lens, `lamps()` among them.

import package::cube::entities::theme::kit::lib::core::{WALL, FLOOR, OWNED, CEILING, TRIM, ROOM, DOORWAY_AT, DOORWAY_TO, Surf, toSides, alongWall, Material, polished, embossed, alongSlant, cornerToward, fitsWall};
import package::cube::entities::theme::kit::lib::walls::{slantStands, halfStands, toSlant, toNearestSide};
import package::gpu::shared::shader::hash::{mix32, hashOf, unitOf, fbm};
import package::cube::entities::theme::kit::lib::finish::{band, plaster, damp};
import package::cube::entities::theme::kit::lib::stuff::stuff;
import package::cube::entities::theme::dwelling::household::lib::household::{sideWord, wallWord, boxAway, within, fromLamp, burning, herringbone, figure};

/// Where a wall's painted doors stand, metres along it: the last centred
/// where a doorway may be cut, so a real door takes its place.
const DOORS = 4.0;
const LAST_DOOR = (DOORWAY_AT + DOORWAY_TO) * 0.5;
const FIRST_DOOR = ROOM.x - LAST_DOOR;
const DOOR_PITCH = (LAST_DOOR - FIRST_DOOR) / (DOORS - 1.0);

/// Half the width of a painted door in its casing.
const CASING = 0.455;

/// The painted door nearest `along` metres along its wall: its slot, and
/// metres from its middle to the point.
fn nearestDoor(along: f32) -> vec2f {
  let slot = clamp(round((along - FIRST_DOOR) / DOOR_PITCH), 0.0, DOORS - 1.0);
  return vec2f(slot, along - FIRST_DOOR - slot * DOOR_PITCH);
}

/// What comes under door `slot` of the wall with word `wall`: nothing, a
/// lamp left on, or a television.
fn underDoor(wall: u32, slot: f32, time: f32) -> vec3f {
  let word = hashOf(wall, u32(slot) + 0x9u);
  let roll = unitOf(word);
  if (roll > 0.34) {
    return vec3f(0.0);
  }
  if (roll > 0.1) {
    return vec3f(1.0, 0.56, 0.2);
  }
  let frame = unitOf(hashOf(word, u32(time * 7.0)));
  return vec3f(0.3, 0.5, 1.0) * (0.25 + 0.9 * frame);
}

fn doored(s: Surf) -> Material {
  let along = alongWall(s);
  let nearest = nearestDoor(along);
  let slot = nearest.x;
  let fits = fitsWall(s, along - nearest.y, CASING);
  let x = select(ROOM.x, nearest.y, fits);
  let y = s.p.y;
  let wall = wallWord(s);
  let word = hashOf(wall, u32(slot));

  let stripe = band(fract(along / 0.09) * 0.09, 0.045, 0.01);
  let ground = plaster(s, vec3f(0.03, 0.085, 0.055));
  let gold = vec3f(0.42, 0.29, 0.09);
  let yellowed =
    1.0 - 0.3 * smoothstep(1.2, ROOM.y, y) * fbm(s.uv * 1.7, s.seed ^ 0x91u, 3);
  let paper = mix(ground, gold, 0.8 * stripe) * yellowed;
  let skirting = within(y - 0.16, 0.004);
  let board = vec3f(0.42, 0.39, 0.31);

  let leaf = boxAway(vec2f(x, y - 0.5), vec2f(0.38, 1.52));
  let casing = boxAway(vec2f(x, y - 0.5), vec2f(CASING, 1.6));
  let onLeaf = within(leaf, 0.003);
  let onCasing = within(casing, 0.003);
  let column = abs(x) - 0.185;
  let panel =
    min(
      boxAway(vec2f(column, y - 1.4), vec2f(0.125, 0.5)),
      boxAway(vec2f(column, y - 0.45), vec2f(0.125, 0.27)),
    );
  let sunk = smoothstep(0.0, 0.018, -panel);
  let side = select(-1.0, 1.0, (word & 1u) == 0u);
  let knob = length(vec2f(x - side * 0.3, y - 1.0));
  let onKnob = within(knob - 0.028, 0.003);
  let rose = within(knob - 0.04, 0.003);
  let keyhole =
    within(boxAway(vec2f(x - side * 0.3, y - 0.9), vec2f(0.004, 0.012)), 0.002);

  let tint = unitOf(mix32(word));
  let cream = mix(vec3f(0.5, 0.46, 0.36), vec3f(0.44, 0.36, 0.22), tint * tint);
  let odd = unitOf(mix32(word ^ 0x33u)) > 0.93;
  let paint = select(cream, vec3f(0.16, 0.02, 0.02), odd);
  let brushed = fbm(vec2f(s.uv.x * 90.0, s.uv.y * 4.0), 0x92u, 2);
  let grime =
    1.0 - 0.35 * within(knob - 0.14, 0.12) * fbm(s.uv * 30.0, word, 2);
  let door = paint * (0.9 + 0.12 * brushed) * (1.0 - 0.18 * sunk) * grime;
  let brass = vec3f(0.5, 0.33, 0.08);

  let gap = onLeaf * within(y - 0.014, 0.003);
  let under = underDoor(wall, slot, s.time);
  var albedo = mix(paper, board, skirting);
  albedo = mix(albedo, cream * 0.92, onCasing);
  albedo = mix(albedo, door, onLeaf);
  albedo = mix(albedo, brass * 0.8, rose * onLeaf);
  albedo = mix(albedo, brass, onKnob);
  albedo = mix(albedo, vec3f(0.004), max(keyhole, gap));
  let emission = under * (2.2 * gap + 0.9 * keyhole);
  let gloss = mix(mix(0.06, 0.45, max(onCasing, skirting)), 0.8, onKnob);
  let height =
    0.6 * onCasing
      + 0.3 * skirting
      - 0.5 * onLeaf * (1.0 + sunk)
      + 2.0 * onKnob
      + 0.02 * brushed * onCasing
      + 0.03 * stripe;
  return
    embossed(s, Material(albedo, emission, gloss, vec3f(0.0)), height, 0.02);
}

/// Light from under door `door`, by nearestDoor, of the room's wall `wall`, as
/// the floor `away` metres from that wall takes it.
fn spilledFrom(s: Surf, wall: u32, door: vec2f, away: f32) -> vec3f {
  let fan = within(abs(door.y) - 0.34 - 0.25 * away, 0.08 + 0.3 * away);
  return underDoor(sideWord(s, wall), door.x, s.time) * fan * exp(-away * 5.0);
}

/// Light from under the doors of the room's walls, as the floor takes it.
fn spilled(s: Surf) -> vec3f {
  let toSide = toSides(s);
  let past = any(s.square != vec2i(0));
  var sum = vec3f(0.0);
  for (var side = 0u; side < 4u; side++) {
    if (toSide[side] < 1.2) {
      let along = select(s.p.x, s.p.z, (side & 1u) == 0u);
      let door = nearestDoor(along);
      if (halfStands(s, side, u32(2.0 * (along - door.y) > ROOM.x))) {
        sum += spilledFrom(s, side, door, toSide[side]);
      }
    }
    // The four corners, too, are numbered 0 to 3.
    let away = toSlant(s, s.square, side);
    if (away < 1.2 && slantStands(s, side)) {
      let corner = select(side, cornerToward(vec2f(s.square)), past);
      let door = nearestDoor(0.5 * ROOM.x + alongSlant(s.p.xz, side));
      sum += spilledFrom(s, 4u + corner, door, away);
    }
  }
  return sum;
}

fn parquet(s: Surf) -> Material {
  let block = herringbone(s.uv, 0.09, 5, 0x93u);
  let grain = figure(block.at, 0x94u);
  let oak =
    mix(
      vec3f(0.1, 0.045, 0.018),
      vec3f(0.2, 0.1, 0.04),
      block.word,
    ) * (0.6 + 0.6 * grain);
  let joint = smoothstep(0.0, 0.003, block.edge);
  let worn = fbm(s.uv * 0.6, 0x95u, 3);
  let floor =
    Material(
      oak * mix(0.35, 1.0, joint),
      oak * spilled(s) * 1.6,
      (0.3 + 0.4 * worn) * joint,
      vec3f(0.0),
    );
  return
    embossed(
      s,
      floor,
      joint + 0.15 * grain + 2.0 * fbm(s.uv * 1.2, 0x96u, 2),
      0.0008,
    );
}

fn rosed(s: Surf) -> Material {
  let off = fromLamp(s, 1);
  let r = length(off);
  let turn = atan2(off.y, off.x);
  let petals = 0.5 + 0.5 * cos(turn * 12.0);
  let rose = within(r - 0.42 - 0.04 * petals, 0.01);
  let rings =
    rose * (0.5 + 0.5 * cos(r * 75.0)) + rose
      * 0.6
      * petals
      * smoothstep(0.2, 0.4, r);
  let coving = within(toNearestSide(s) - 0.1, 0.08);
  let white = plaster(s, vec3f(0.5, 0.47, 0.4)) * (1.0 - 0.45 * damp(s));
  let dome = within(r - 0.17, 0.006);
  let frosted = 0.75 + 0.25 * sqrt(max(1.0 - r * r / 0.03, 0.0));
  let glow = lamps().colour * (3.2 * dome * frosted * burning(s, lamps()));
  let albedo = mix(white, vec3f(0.55, 0.5, 0.4), dome);
  let lip = band(r, 0.18, 0.012);
  let ceiling =
    Material(
      mix(albedo, vec3f(0.4, 0.27, 0.08), lip),
      glow,
      0.6 * lip,
      vec3f(0.0),
    );
  return embossed(s, ceiling, rings + 1.5 * coving - 2.0 * dome, 0.012);
}

fn themeMaterial(s: Surf) -> Material {
  switch s.kind {
    case WALL: {
      return doored(s);
    }
    case FLOOR, OWNED: {
      return parquet(s);
    }
    case CEILING: {
      return rosed(s);
    }
    case TRIM: {
      return polished(plaster(s, vec3f(0.46, 0.42, 0.33)), 0.4);
    }
    default: {
      return stuff(s);
    }
  }
}
