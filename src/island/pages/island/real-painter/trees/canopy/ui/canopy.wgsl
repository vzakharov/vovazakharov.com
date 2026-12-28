// The forest from afar: over each tile of land one shell at the height of the
// tallest crown, and under every pixel of it the eye's ray walked down through
// the crowns standing there, one to a spot of the trees' own lattice wherever
// the forest's cover holds one. A crown is a solid with a top, a flank and a
// gap to its neighbour, so the canopy has depth and breaks up at its edges.
// The shell is looked down on: seen from under its height it draws nothing.

import package::gpu::shared::shader::hash::{cellHash, mix32, unitOf, valueNoise, valueNoiseIn};
import package::island::shared::frame::frame_block::{frame};
import package::island::pages::island::real_painter::trees::tree::ui::tree_constants::{TREE_BROADLEAF_COLOUR, TREE_CONIFER_COLOUR, TREE_GROWTH, TREE_GROWTH_STEP, TREE_GROWTH_STOPS, TREE_LEAVES, TREE_NEAREST_REACH, treeGoneAt};
import package::island::pages::island::real_painter::trees::tree::ui::tree_light::{treeLit};
import package::island::pages::island::real_painter::trees::tree::ui::tree_surface::{treeTint};

/// Metres the shell lies over the ground: no crown stands taller.
const CANOPY_TOP = 23.0;

/// Stops the ray makes through the canopy, and the halvings that then close
/// in on the crown's face.
const STOPS = 14;
const HALVINGS = 4;

/// Metres of the ray walked at most under the shell.
const REACH_DOWN = 70.0;
/// Metres the ground may fall away under the walk at most. A crown stands on
/// the plane the shell's triangle lays out, and the ground bends off it as the
/// land's normals turn: past a crest a crown farther on hangs in the air.
const SAGS_AT_MOST = 1.5;

struct CanopyVertex {
  @builtin(vertex_index) index: u32,
  /// Metres about the tile's centre.
  @location(0) position: vec3f,
  @location(1) level: f32,
  @location(2) normal: vec4f,
  @location(3) cover: vec4f,
  /// The piece's centre in metres about the eye, and what its clip depth is
  /// scaled by.
  @location(4) piece: vec4f,
  /// The lattice's vertices a side, the spots one of its cells spans, and
  /// the spot at its south-west corner.
  @location(5) lattice: vec4f,
  /// The cube's face the tile lies on.
  @location(6) face: vec4f,
}

struct CanopyVarying {
  @builtin(position) clip: vec4f,
  /// Metres about the eye.
  @location(0) about: vec3f,
  /// Spots east and north of the tile's south-west corner.
  @location(1) local: vec2f,
  @location(2) level: f32,
  @location(3) cover: f32,
  /// The land's own normal.
  @location(5) normal: vec3f,
  /// The spot at the tile's south-west corner, and the tile's face.
  @location(4) @interpolate(flat) origin: vec3i,
}

@vertex
fn canopyVertex(vertex: CanopyVertex) -> CanopyVarying {
  let grid = u32(vertex.lattice.x);
  var out: CanopyVarying;
  out.about =
    vertex.position + vertex.piece.xyz + frame.zenith.xyz * CANOPY_TOP;
  out.clip = frame.viewProjection * vec4f(out.about, 1.0);
  out.clip.z *= vertex.piece.w;
  out.local =
    vec2f(
      f32(vertex.index % grid),
      f32(vertex.index / grid),
    ) * vertex.lattice.y;
  out.level = vertex.level;
  out.cover = vertex.cover.x;
  out.normal = vertex.normal.xyz;
  out.origin = vec3i(vec2i(vertex.lattice.zw), i32(vertex.face.x));
  return out;
}

/// The forest standing where a pixel of the shell is: all a crown is told by
/// that does not change along the ray.
struct CanopyStand {
  origin: vec3i,
  cover: f32,
  /// The share of conifers, and how tall a tree grows (`TREE_GROWTH`).
  growth: vec2f,
  /// Metres a spot is long, east and north.
  spot: vec2f,
  /// The shell's point over the tile's south-west spot in metres about the
  /// eye, and the metres a spot east and a spot north move it.
  corner: vec3f,
  east: vec3f,
  north: vec3f,
}

/// The nearest crown to a point of the canopy.
struct CanopyCrown {
  /// How deep in the crown the point is: 1 at its heart, 0 on its face, less
  /// outside it.
  depth: f32,
  /// The crown's face there, by its lean east, north and up.
  lean: vec3f,
  /// The share of the sky reaching the point.
  open: f32,
  conifer: bool,
  /// The crown's own word.
  word: u32,
}

/// Smooth noise in [0, 1), a lattice cell `1 << shift` spots wide, at the
/// point `local` spots from the spot `origin`: the whole spots are counted in
/// integers, so its grain holds however far the tile lies from its face's
/// corner.
fn spotNoise(origin: vec2i, local: vec2f, shift: u32, salt: u32) -> f32 {
  let whole = origin + vec2i(floor(local));
  let inner = whole & vec2i((1 << shift) - 1);
  return
    valueNoiseIn(
      whole >> vec2u(shift),
      (vec2f(inner) + fract(local)) / f32(1u << shift),
      salt,
    );
}

/// The share of conifers and the stature of trees `level` metres above the sea.
fn growthAt(level: f32) -> vec2f {
  let at = clamp(level / TREE_GROWTH_STEP, 0.0, f32(TREE_GROWTH_STOPS - 1));
  let stop = min(u32(at), u32(TREE_GROWTH_STOPS - 2));
  return mix(TREE_GROWTH[stop], TREE_GROWTH[stop + 1u], at - f32(stop));
}

/// The crown nearest the point `local` spots from the tile's corner and
/// `height` metres over the ground. A crown's middle keeps a quarter of a
/// spot from its spot's sides and is under two thirds of a spot wide, so the
/// four spots about the point hold every crown that could reach it.
fn crownAt(stand: CanopyStand, local: vec2f, height: f32) -> CanopyCrown {
  var best: CanopyCrown;
  best.depth = -1.0;
  let base = vec2i(floor(local - 0.5));
  for (var n = 0; n < 4; n++) {
    let spot = base + vec2i(n & 1, n >> 1);
    let word = cellHash(stand.origin.xy + spot, 0x7ee5u + u32(stand.origin.z));
    // Some spots stand empty however full the forest, so ground shows dark
    // between the crowns.
    if (unitOf(word) >= 0.85 * stand.cover) {
      continue;
    }
    let placed = mix32(word ^ 0x9e3779b9u);
    let sized = mix32(placed ^ 0x51ed270bu);
    let kind = mix32(sized);
    let middle =
      vec2f(spot) + 0.25 + 0.5 * vec2f(unitOf(placed), unitOf(mix32(placed)));
    // A crown stands whole where a tree of the nearest tier would go, read at
    // its own middle, so every pixel of it agrees: the bend of the lattice
    // shifts that point by under half a spot, the same for the whole crown.
    let away =
      length(stand.corner + stand.east * middle.x + stand.north * middle.y);
    if (away < treeGoneAt(TREE_NEAREST_REACH, unitOf(kind ^ 0x2545f491u))) {
      continue;
    }
    // Many small crowns and few big ones.
    let size = unitOf(sized) * unitOf(sized);
    let widest = 0.6 * min(stand.spot.x, stand.spot.y);
    let off = (local - middle) * stand.spot;
    let out = length(off);
    var crown: CanopyCrown;
    crown.word = word;
    crown.conifer = unitOf(kind) < stand.growth.x;
    if (crown.conifer) {
      let top = (12.0 + 10.0 * size) * stand.growth.y;
      let wide = min(2.3 + 1.3 * size, widest);
      let foot = 0.15 * top;
      let up = (height - foot) / (top - foot);
      let taper = max(1.0 - up, 1e-3);
      crown.depth = min(1.0 - out / (wide * taper), up * 6.0);
      crown.lean = vec3f(off / max(out, 1e-3), 0.4);
      crown.open = 0.3 + 0.7 * clamp(up, 0.0, 1.0);
    } else {
      let top = (10.0 + 7.0 * size) * stand.growth.y;
      let wide = min(2.8 + 4.2 * size, widest);
      let heart = 0.62 * top;
      let half = 0.38 * top;
      let up = (height - heart) / half;
      crown.depth = 1.0 - (out * out / (wide * wide) + up * up);
      crown.lean = vec3f(off / (wide * wide), up / half);
      crown.open = 0.35 + 0.65 * clamp(0.5 + 0.5 * up, 0.0, 1.0);
    }
    if (crown.depth > best.depth) {
      best = crown;
    }
  }
  return best;
}

/// What the eye sees of the canopy through a pixel of the shell.
struct CanopySeen {
  /// The radiance, and the share of the pixel the canopy covers.
  colour: vec4f,
  /// The depth of the crown's face.
  depth: f32,
}

fn canopySeen(in: CanopyVarying) -> CanopySeen {
  let aboutX = dpdx(in.about);
  let aboutY = dpdy(in.about);
  let localX = dpdx(in.local);
  let localY = dpdy(in.local);
  let levelX = dpdx(in.level);
  let levelY = dpdy(in.level);
  let normalX = dpdx(in.normal);
  let normalY = dpdy(in.normal);
  let turned = localX.x * localY.y - localX.y * localY.x;
  // A pixel wider than a crown shows the land's own canopy colour.
  let footprint = min(length(aboutX), length(aboutY));
  // A crown here has no trunk, so one standing alone hangs in the air: only
  // forest thick enough for crowns to touch is drawn.
  let cover =
    (1.0 - smoothstep(2.0, 4.5, footprint)) * smoothstep(0.35, 0.6, in.cover);
  var seen: CanopySeen;
  seen.depth = in.clip.z;
  // A tile's triangle spanning the shore carries its forest out over the sea.
  if (in.level < 0.5 || cover <= 0.0 || abs(turned) < 1e-12) {
    discard;
  }
  // The ground's own axes: a spot east and a spot north, metres.
  let east = (aboutX * localY.y - aboutY * localX.y) / turned;
  let north = (aboutY * localX.x - aboutX * localY.x) / turned;
  let zenith = frame.zenith.xyz;
  let ray = normalize(in.about);
  // The ray a metre on, in spots east and north and metres up.
  let volume = dot(east, cross(north, zenith));
  let along =
    vec3f(
      dot(ray, cross(north, zenith)),
      dot(ray, cross(zenith, east)),
      dot(ray, cross(east, north)),
    ) / volume;

  var stand: CanopyStand;
  stand.origin = in.origin;
  stand.cover = in.cover;
  stand.growth = growthAt(in.level);
  stand.spot = vec2f(length(east), length(north));
  stand.corner = in.about - east * in.local.x - north * in.local.y;
  stand.east = east;
  stand.north = north;
  // The lattice read bent by half a spot over some four, so its rows and
  // columns do not rule the forest; neighbours stay neighbours, so the four
  // spots about a point still hold its crowns.
  let local =
    in.local + 0.9 * (vec2f(
      spotNoise(in.origin.xy, in.local, 2u, 0x5a17u),
      spotNoise(in.origin.xy, in.local, 2u, 0x5a18u),
    ) - 0.5);

  // A ray skimming the shell crosses many crowns between two stops, so only a
  // shell looked down on holds crowns: one seen along its own plane, or from
  // under its height, is the land's own colour. A shell standing over the
  // eye is looked down on only where its ground faces the eye steeply: on a
  // crest's flat the walk would run on past the ground into the air.
  let over = smoothstep(-10.0, 10.0, dot(in.about, zenith));
  let steep = smoothstep(mix(0.08, 0.3, over), mix(0.22, 0.45, over), -along.z);
  if (steep <= 0.0) {
    discard;
  }
  // How the land's level and normal change a metre along the ray: a spot east
  // and a spot north mapped back through the pixel's own steps.
  let levelOn =
    (along.x * (levelX * localY.y - levelY * localX.y) + along.y * (levelY * localX.x - levelX * localY.x)) / turned;
  let normalOn =
    (along.x * (normalX * localY.y - normalY * localX.y) + along.y * (normalY * localX.x - normalX * localY.x)) / turned;
  // The ground falls away from the plane by half the normal's turn times the
  // metres strayed sideways, over the walk: the walk stops before that passes
  // `SAGS_AT_MOST`.
  let sideways = length(east * along.x + north * along.y);
  let bends = max(length(normalOn) * sideways, 1e-9);
  // Metres along the ray from the shell on through the canopy to the ground.
  let end =
    min(
      min(CANOPY_TOP / -along.z, REACH_DOWN),
      sqrt(2.0 * SAGS_AT_MOST / bends),
    );
  // A crown about a stop has its middle on the shell no further from the eye
  // than the stop, the climb back to the shell, and two spots each way: a stop
  // nearer than that to where the first crowns stand holds none, so it is
  // passed over as a miss without reading the four spots.
  let eyeAway = length(in.about);
  let crownsFrom =
    treeGoneAt(TREE_NEAREST_REACH, 0.0)
      - CANOPY_TOP
      - 2.0 * (stand.spot.x + stand.spot.y);
  var before = 0.0;
  var at = 0.0;
  var crown: CanopyCrown;
  crown.depth = -1.0;
  for (var stop = 0; stop < STOPS; stop++) {
    at = end * (f32(stop) + 0.5) / f32(STOPS);
    if (eyeAway + at < crownsFrom) {
      before = at;
      continue;
    }
    crown = crownAt(stand, local + along.xy * at, CANOPY_TOP + along.z * at);
    if (crown.depth > 0.0) {
      break;
    }
    before = at;
  }
  if (crown.depth <= 0.0) {
    discard;
  }
  for (var halving = 0; halving < HALVINGS; halving++) {
    let between = 0.5 * (before + at);
    let nearer =
      crownAt(
        stand,
        local + along.xy * between,
        CANOPY_TOP + along.z * between,
      );
    if (nearer.depth > 0.0) {
      at = between;
      crown = nearer;
    } else {
      before = between;
    }
  }

  // The ground under the crown, read off the triangle's own slope: a crown
  // the walk found past a shore stands over the sea.
  if (in.level + levelOn * at < 0.5) {
    discard;
  }
  let hit = in.about + ray * at;
  let spots = local + along.xy * at;
  // Leaves in clumps over the crown's face, each its own green.
  let clump = valueNoise(spots * 5.0, 0x3c1du);
  let fine = valueNoise(spots * 17.0, 0x3c1eu);
  let normal =
    normalize(
      normalize(east) * (crown.lean.x + (clump - 0.5) * 0.25)
        + normalize(north) * (crown.lean.y + (fine - 0.5) * 0.25)
        + zenith * crown.lean.z,
    );
  let tinted = mix32(crown.word ^ 0x1b873593u);
  // Stands of darker and lighter trees some sixteen spots across.
  let stood = 0.8 + 0.4 * spotNoise(in.origin.xy, spots, 4u, 0x5a19u);
  let albedo =
    select(TREE_BROADLEAF_COLOUR, TREE_CONIFER_COLOUR, crown.conifer)
      * treeTint(unitOf(tinted), unitOf(mix32(tinted)))
      * (0.7 + 0.35 * clump + 0.25 * fine)
      * stood;
  seen.colour =
    vec4f(
      treeLit(
        albedo,
        TREE_LEAVES,
        normal,
        crown.open * (0.75 + 0.25 * clump),
        hit,
      ),
      cover * steep,
    );
  // Depth falls as the view's own grows, the near plane over it.
  seen.depth =
    clamp(
      in.clip.z
        * dot(frame.forward.xyz, in.about)
        / max(dot(frame.forward.xyz, hit), 1e-3),
      0.0,
      1.0,
    );
  return seen;
}

struct CanopyDrawn {
  @location(0) colour: vec4f,
  @builtin(frag_depth) depth: f32,
}

@fragment
fn canopyFragment(in: CanopyVarying) -> CanopyDrawn {
  let seen = canopySeen(in);
  var drawn: CanopyDrawn;
  drawn.colour = seen.colour;
  drawn.depth = seen.depth;
  return drawn;
}

/// The canopy in a pass that keeps depth alone.
@fragment
fn canopyDepth(in: CanopyVarying) -> @builtin(frag_depth) f32 {
  return canopySeen(in).depth;
}
