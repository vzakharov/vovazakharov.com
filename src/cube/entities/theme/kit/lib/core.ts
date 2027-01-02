import { wgsl } from '@/gpu/shared/shader';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import { CEILING_HEIGHT, ROOM_METRES } from '@/cube/shared/lib/room-shape';
import { SURFACES } from '@/cube/shared/lib/surface';

import { AROUND_WGSL } from '../model/around';
import { FLAGS_WGSL } from '../model/flags';

const KINDS = SURFACES.map(
  (name, kind) => `const ${name.toUpperCase()}: u32 = ${String(kind)}u;`,
).join('\n');

/**
 * What every floor's WGSL is written over: the surface kinds by name, the
 * point being shaded as a `Surf`, what a theme answers about it, and the
 * lattice a pattern repeats over.
 */
export const CORE = wgsl(
  'core',
  /* wgsl */ `
${KINDS}

/// A room from its floor to its ceiling, in metres: x east, y up, z south.
const ROOM = vec3f(${ROOM_METRES.toFixed(1)}, ${(ROOM_METRES * CEILING_HEIGHT).toFixed(3)}, ${ROOM_METRES.toFixed(1)});

/// Metres from a wall's west or north end to where a doorway in it may be cut,
/// and to where that cut ends. It is the same span on every wall, so what
/// clears it on all of them clears every door.
const DOORWAY_AT = ${(ROOM_METRES * DOORWAY_CUT.from).toFixed(4)};
const DOORWAY_TO = ${(ROOM_METRES * DOORWAY_CUT.to).toFixed(4)};

/// The middle of something \`half\` a width across, hung a \`share\` 0..1 of
/// the way along its wall from \`first\` metres to the last spot clear of a
/// doorway.
fn shortOfDoorway(first: f32, half: f32, share: f32) -> f32 {
  return mix(first, DOORWAY_AT - 0.1 - half, share);
}

/// The point being shaded, in its own room's terms.
struct Surf {
  /// One of the surface constants above.
  kind: u32,
  /// Metres from the north-west floor corner of the square of the floor the
  /// point is in, a room's side each way: x east, y up, z south.
  p: vec3f,
  /// How many rooms east and south of the point's room that square is: none,
  /// or one through a side, where the room's floor goes on into a corner of the
  /// room beside, up to its slanted wall.
  square: vec2i,
  /// Metres across the face: (east, south) on a floor or ceiling, (along, up)
  /// on anything upright. It runs on through neighbouring rooms, so a pattern
  /// drawn in it has no seam at a doorway.
  uv: vec2f,
  normal: vec3f,
  /// The room's own word: what it has to itself, its timing included, grows
  /// from it.
  seed: u32,
  /// The word of the expanse the point is on, the same in every room it runs
  /// through: the floor, the ceiling, or one face of a line of walls. Stains
  /// and wear grow from it, so they cross from room to room as \`uv\` does. On
  /// anything else it is the room's own word.
  expanse: u32,
  /// Read with litAt, inRestroom, lookOf, isInMetro and isByTrack.
  flags: u32,
  /// Where walls stand about the room, read with standsAt, halvesAt and
  /// slantOf.
  walls: u32,
  around: u32,
  /// The square's column and row on its floor, each modulo 64.
  cell: vec2u,
  /// The face's tint, linear; black where it has none.
  paint: vec3f,
  /// From the eye to the point, unit length, and how far that is in metres.
  view: vec3f,
  far: f32,
  /// The framebuffer pixel, and the same as a 0..1 share of the screen.
  pixel: vec2f,
  screen: vec2f,
  /// Seconds into the hour of the clock every viewer shares, and which hour.
  time: f32,
  hour: u32,
  /// Whether a player's drawing hangs in the room, whose lamps then go out
  /// with its cries alone and never stutter by themselves; and the share of
  /// their light it leaves them, 1 where none hangs.
  haunted: bool,
  power: f32,
};

/// The point in the frame of the room that lights it.
fn inRoom(s: Surf) -> vec3f {
  return s.p + vec3f(f32(s.square.x), 0.0, f32(s.square.y)) * ROOM.x;
}

/// Metres from the point to its square's sides: east, south, west, north.
fn toSides(s: Surf) -> vec4f {
  return vec4f(ROOM.x - s.p.x, ROOM.z - s.p.z, s.p.x, s.p.z);
}

/// The corner of a square that lies \`way\` from its middle: 0 south-east, 1
/// south-west, 2 north-west, 3 north-east.
fn cornerToward(way: vec2f) -> u32 {
  let east = way.x > 0.0;
  return select(select(2u, 3u, east), select(1u, 0u, east), way.y > 0.0);
}

/// Which way corner \`corner\` lies from its square's middle, 1 or -1 east and south.
fn wayToward(corner: u32) -> vec2i {
  let east = corner == 0u || corner == 3u;
  return vec2i(select(-1, 1, east), select(-1, 1, corner < 2u));
}

/// Which way side \`side\` of a square lies from its middle: 0 east, 1 south, 2
/// west, 3 north. Corner \`corner\` is between side \`corner\` and the next.
fn wayOut(side: u32) -> vec2i {
  let out = select(-1, 1, side < 2u);
  return select(vec2i(out, 0), vec2i(0, out), (side & 1u) == 1u);
}

/// Whether an upright point is on a slanted wall, one that runs from the
/// middle of one side of its square to the middle of the next.
fn isSlanted(s: Surf) -> bool {
  return s.kind == WALL && abs(abs(s.normal.x) - abs(s.normal.z)) < 0.2;
}

/// How long a slanted wall is counted: three quarters of a room's side, where
/// it is really its half times the square root of 2, so that a panel or a tile
/// that fits half a side a whole number of times fits it too, squeezed a
/// sixteenth.
const SLANT_LONG = 0.75 * ROOM.x;

/// Metres along the slanted wall across corner \`corner\` of a square, from
/// its middle eastward, to the point of the square \`at\`.
fn alongSlant(at: vec2f, corner: u32) -> f32 {
  let east = select(at.x + at.y - ROOM.x, at.x - at.y, (corner & 1u) == 0u);
  return SLANT_LONG / ROOM.x * east;
}

/// The wall an upright point is on, by number: the side of the room it closes,
/// or, slanted, 4 and the corner of the room it runs across.
fn wallOf(s: Surf) -> u32 {
  if (isSlanted(s)) {
    return 4u + cornerToward(-s.normal.xz);
  }
  if (abs(s.normal.x) > abs(s.normal.z)) {
    return select(0u, 2u, s.normal.x > 0.0);
  }
  return select(1u, 3u, s.normal.z > 0.0);
}

/// Metres along an upright face from its square's west or north end. A
/// slanted wall is counted from where a straight one with the same middle
/// would start.
fn alongWall(s: Surf) -> f32 {
  if (isSlanted(s)) {
    return 0.5 * ROOM.x + alongSlant(s.p.xz, wallOf(s));
  }
  return select(s.p.x, s.p.z, abs(s.normal.x) > abs(s.normal.z));
}

/// From where to where, by alongWall, the wall an upright point is on goes:
/// all of its room's side, the half of it that stands, or a slanted one's
/// length.
fn wallSpan(s: Surf) -> vec2f {
  let middle = 0.5 * ROOM.x;
  let wall = wallOf(s);
  if (wall >= 4u) {
    return middle + vec2f(-0.5, 0.5) * SLANT_LONG;
  }
  let first = standsAt(s, wall & 1u, u32(wall < 2u), 2u);
  let second = standsAt(s, wall & 1u, u32(wall < 2u), 3u);
  return
    vec2f(
      select(0.0, middle, second && !first),
      select(ROOM.x, middle, first && !second),
    );
}

/// Whether something \`half\` a width across fits on the wall an upright point
/// is on, hung with its middle \`at\` metres along it by alongWall.
fn fitsWall(s: Surf, at: f32, half: f32) -> bool {
  // A centimetre's slack keeps what ends at a corner from rounding past it.
  let span = wallSpan(s) + vec2f(-0.01, 0.01);
  return at - half >= span.x && at + half <= span.y;
}

/// Metres along its wall from the point to the nearer of two things hung
/// \`inset\` metres from either end of it, or to the one in the middle of a
/// slanted wall.
fn fromPair(s: Surf, inset: f32) -> f32 {
  let along = alongWall(s);
  if (isSlanted(s)) {
    return along - 0.5 * ROOM.x;
  }
  return min(along, ROOM.x - along) - inset;
}

/// What a surface is: its colour, the light it gives off, how polished it
/// is, 0 (chalk) to 1 (a mirror), and its relief — what is added to the
/// face's normal before it is lit, zero for a flat face.
struct Material {
  albedo: vec3f,
  emission: vec3f,
  gloss: f32,
  relief: vec3f,
};

fn matte(albedo: vec3f) -> Material {
  return Material(albedo, vec3f(0.0), 0.0, vec3f(0.0));
}

fn polished(albedo: vec3f, gloss: f32) -> Material {
  return Material(albedo, vec3f(0.0), gloss, vec3f(0.0));
}

fn glowing(albedo: vec3f, emission: vec3f) -> Material {
  return Material(albedo, emission, 0.0, vec3f(0.0));
}

/// \`m\` with relief: \`height\` is the surface's height at the point in any
/// unit, and \`depth\` how many metres one unit of it stands proud. It
/// flattens with distance, where its grain is finer than a pixel.
fn embossed(s: Surf, m: Material, height: f32, depth: f32) -> Material {
  // A pixel past the face's edge may be taken for another square's.
  let at = inRoom(s);
  let dpx = dpdx(at);
  let dpy = dpdy(at);
  let r1 = cross(dpy, s.normal);
  let r2 = cross(s.normal, dpx);
  let det = dot(dpx, r1);
  let slope = (dpdx(height) * r1 + dpdy(height) * r2) * depth;
  let near = 1.0 / (1.0 + s.far * s.far / 150.0);
  let relief = -slope * sign(det) * near / max(abs(det), 1e-9);
  return Material(m.albedo, m.emission, m.gloss, m.relief + clamp(relief, vec3f(-2.0), vec3f(2.0)));
}

/// \`uv\` within its cell of a lattice of \`size\`, from the cell's middle.
fn repeated(uv: vec2f, size: vec2f) -> vec2f {
  return (fract(uv / size) - 0.5) * size;
}

/// \`x\` within its interval of a row of them \`size\` long, from the middle.
fn spaced(x: f32, size: f32) -> f32 {
  return (fract(x / size) - 0.5) * size;
}

/// 0 where the point's cell, on a row of them \`size\` long along its wall's
/// \`uv.x\`, overlaps the span a doorway may be cut in or runs past an end of
/// the wall; 1 elsewhere. A row whose \`size\` divides the room's has the same
/// cells counted from either end of the wall.
fn uncut(s: Surf, size: f32) -> f32 {
  let start = alongWall(s) - fract(s.uv.x / size) * size;
  let end = start + size;
  let doorway = start < DOORWAY_TO && end > DOORWAY_AT && !isSlanted(s);
  let fits = fitsWall(s, start + 0.5 * size, 0.5 * size);
  return f32(fits && !doorway);
}

/// What a point mirroring its surroundings leaves for the frame to finish:
/// the share of what lies along its reflection it shows, the plane it
/// reflects off, how many metres the reflection blurs per metre it runs, and
/// \`fallback\`, the lamps' light it shows where the frame cannot see along
/// the reflection.
struct Mirror {
  strength: f32,
  normal: vec3f,
  blur: f32,
  fallback: vec3f,
};

/// The mirror of the point being shaded, none until its light says so; the
/// stage hands it on beside the point's light, and what dims that light on
/// its way to the eye dims \`strength\` with it.
var<private> mirroring: Mirror;

/// The pixel a floor's lens is asked for.
struct Lens {
  /// Its place on the screen, 0 to 1 from the top left, and in pixels.
  uv: vec2f,
  pixel: vec2f,
  /// The screen's size in pixels.
  size: vec2f,
  /// The shared clock, as a Surf has it.
  time: f32,
  hour: u32,
  /// How absorbed the player is by a game before them, 0 to 1: a lens may
  /// fade for an eye that has stopped noticing it.
  absorbed: f32,
};

// The stage supplies what a lens looks at:
//   fn sceneAt(uv: vec2f) -> vec4f   the lit scene there, and in \`a\` how many
//                                    metres off it is
//   fn glowAt(uv: vec2f) -> vec3f    the scene's bright parts, spread wide

${AROUND_WGSL}
${FLAGS_WGSL}
`,
);
