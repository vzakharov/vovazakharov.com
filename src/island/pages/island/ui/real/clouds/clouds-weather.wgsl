// The weather over the planet, baked into cube maps: where cloud stands and
// of what kind. Belts by latitude, each laying its kind over the last — fair
// cumulus in patches, trade cumulus in clumps, flat decks in the subtropics
// and over the polar seas — and the cyclones round each storm track, a comma
// of front wound toward its low, broken cumulus in the cold air behind it and
// an ice shield over it. Slow: rebaked as the storms' clock moves, never per
// frame. The map says only how much and how high; the march carves the heaps.

import package::gpu::shared::shader::hash::{hashOf, pointHash, unitOf};

struct WeatherBake {
  /// Texels a side of a face.
  size: u32,
  /// How many lives the cyclones have lived this turn of the field.
  storms: f32,
  /// The field's drift east about the pole, as a cosine and a sine.
  drift: vec2f,
}

@group(0) @binding(0) var<uniform> weatherBake: WeatherBake;
@group(0) @binding(1) var amounts: texture_storage_2d_array<rgba16float, write>;
@group(0) @binding(2) var layers: texture_storage_2d_array<rgba16float, write>;

const DEGREE = 0.017453292519943295;
const TURN = 6.283185307179586;

/// Waves round the unit sphere of the four noises the map is drawn from: the
/// belts' meanders, the patches a regime holds, the clusters within them, and
/// their ragged edges.
const MAP_WAVES = vec4f(2.5, 5.3, 11.0, 41.0);
/// Waves round the unit sphere of the lumps the weather gathers its heaps
/// in, some sixty kilometres a wave, three texels of the map, so the map
/// still holds their shape; and of the gatherings that crowd the lumps in
/// some stretches of sky and leave others open.
const LUMP_WAVES = vec2f(104.0, 32.0);
/// Cyclones round each hemisphere's storm track, and the lives each lives in
/// one turn of the field.
const STORMS_ROUND = 7.0;
const STORM_LIVES = 8.0;
/// The tallest a deep cloud's tops stand, metres.
const HIGHEST_TOP = 11500.0;

/// Value noise over `at`, -1 to 1, a wave a unit.
fn noise3(at: vec3f, salt: u32) -> f32 {
  let cell = vec3i(floor(at));
  let f = fract(at);
  let u = f * f * (3.0 - 2.0 * f);
  var corners: array<f32, 8>;
  for (var i = 0; i < 8; i++) {
    let o = vec3i(i & 1, (i >> 1) & 1, (i >> 2) & 1);
    corners[i] = unitOf(pointHash(cell + o, salt));
  }
  let x0 = mix(corners[0], corners[1], u.x);
  let x1 = mix(corners[2], corners[3], u.x);
  let x2 = mix(corners[4], corners[5], u.x);
  let x3 = mix(corners[6], corners[7], u.x);
  return 2.0 * mix(mix(x0, x1, u.y), mix(x2, x3, u.y), u.z) - 1.0;
}

/// A bell over `x`, radians, centred `centre` degrees and `sigma` wide.
fn bell(x: f32, centre: f32, sigma: f32) -> f32 {
  let off = (x - centre * DEGREE) / (sigma * DEGREE);
  return exp(-off * off);
}

/// What kind of low or deep cloud a place has. In `cover`: the amount, under
/// zero clear but for what the cumulus cells lift; how far the cells move it;
/// how flat the tops are, 0 heaped by their cover to 1 one level; and how much
/// of a full cloud's water a metre holds. In `layer`: the bases' height and
/// the highest tops', metres.
struct Row {
  cover: vec4f,
  layer: vec2f,
}

/// `over` laid on `under` by `share`.
fn lay(under: Row, over: Row, share: f32) -> Row {
  return
    Row(
      mix(under.cover, over.cover, share),
      mix(under.layer, over.layer, share),
    );
}

/// A cyclone's reach, radians of the sphere, where its front's tail has
/// thinned to a third; how far a hemisphere's ring is turned off the other's,
/// in cyclones; the bearing of a cold front one reach out, anticlockwise from
/// east with the pole up.
const REACH = 0.12;
const RING_TURN = 0.19;
const TAIL = -110.0 * DEGREE;
/// How far a front's cloud reaches on its warm side and on its cold one, in
/// its own widths.
const WARM_FEATHER = 1.7;
const COLD_EDGE = 0.45;

/// How much of a spiral band `broad` times the front's width a place `turn`
/// round the spiral is in, the band lying `ahead` radians on from the front.
fn bandAt(turn: f32, wide: f32, broad: f32, ahead: f32) -> f32 {
  let half = wide * wide * 0.5 * broad * broad;
  let away = 1.0 - cos(turn - ahead);
  return 1.0 - smoothstep(half * 0.05, half, away);
}

/// How much of the front a place `turn` round the spiral is in: feathered out
/// ahead of it, on the warm side, and cut close behind, where the cold air
/// comes in.
fn frontAt(turn: f32, wide: f32) -> f32 {
  let across = sin(turn);
  let warm = 1.0 - smoothstep(0.0, wide * WARM_FEATHER, across);
  let behind = 1.0 - smoothstep(0.0, wide * COLD_EDGE, -across);
  return
    select(behind, warm * warm, across > 0.0) * smoothstep(
      -0.1,
      0.3,
      cos(turn),
    );
}

/// What the cyclones over a place amount to: the front and the comma's head,
/// the cold air behind it, the ice shield over it, and streaks along the
/// spiral, -1 to 1.
struct Storm {
  front: f32,
  cold: f32,
  shield: f32,
  grain: f32,
}

/// A cyclone's own number for `salt`, 0 to 1, new each life.
fn seedOf(id: u32, epoch: u32, salt: u32) -> f32 {
  return unitOf(hashOf(hashOf(id, epoch), salt));
}

/// The cyclones over `spot`, each a spiral band wound toward its low the way
/// its hemisphere turns, tightening through its life; `warp` moves the spot
/// off its place, radians east and poleward, so no two are one shape.
fn stormsOver(spot: vec3f, warp: vec2f) -> Storm {
  let hemisphere = select(-1.0, 1.0, spot.y >= 0.0);
  let width = TURN / STORMS_ROUND;
  let turned = hemisphere * RING_TURN;
  let home = floor(atan2(-spot.z, spot.x) / width + turned);
  let side = select(1u, 0u, hemisphere > 0.0);
  var out = Storm(0.0, 0.0, 0.0, 0.0);
  var weighed = 0.0;
  // The cyclones either side reach in over this one's cell.
  for (var k = -1; k <= 1; k++) {
    let cell = home + f32(k);
    let id = u32(cell - STORMS_ROUND * floor(cell / STORMS_ROUND)) + 16u * side;
    let lived = seedOf(id, 99u, 7u) * STORM_LIVES + weatherBake.storms;
    let life = fract(lived);
    let epoch = u32(floor(lived)) % u32(STORM_LIVES);
    let lon =
      (cell + 0.5 + 0.5 * (seedOf(id, epoch, 13u) - 0.5) - turned) * width;
    let lat = (seedOf(id, epoch, 29u) * 14.0 + 42.0) * DEGREE;
    let across = cos(lat);
    let up = sin(lat) * hemisphere;
    let centre = vec3f(across * cos(lon), up, -across * sin(lon));
    let east = vec3f(-sin(lon), 0.0, -cos(lon));
    let north = vec3f(-up * cos(lon), across, up * sin(lon));
    let off = spot - centre;
    let x = dot(off, east) + warp.x;
    let y = dot(off, north) * hemisphere + warp.y;
    let reach = (0.5 * seedOf(id, epoch, 41u) + 0.8) * REACH;
    let r = sqrt(x * x + y * y) / reach;
    let grown =
      smoothstep(0.0, 0.2, life)
        * (1.0 - smoothstep(0.7, 1.0, life))
        * smoothstep(0.2, 0.5, dot(spot, centre));
    let wound = 1.2 * life + 1.0;
    let turn = atan2(y, x) + wound * log(max(r, 0.15) / (0.8 * r + 1.0)) - TAIL;
    let wide = mix(1.15, 0.2, smoothstep(0.15, 1.6, r));
    let within =
      exp(-r * r / (2.4 * 2.4)) * (1.0 - smoothstep(3.2, 4.2, r)) * grown;
    let banded = frontAt(turn, wide);
    out.front = max(out.front, within * banded);
    out.cold =
      max(
        out.cold,
        smoothstep(0.1, 0.6, -sin(turn))
          * exp(-r * r / (1.8 * 1.8))
          * smoothstep(0.3, 0.7, r)
          * grown
          * (1.0 - banded),
      );
    let shielded = within * bandAt(turn, wide, 2.5, 0.5);
    if (shielded > 0.001) {
      out.shield = max(out.shield, shielded);
      // Where two shields meet, each grain counts by its own: no seam.
      let weight = shielded * shielded;
      weighed += weight;
      out.grain +=
        noise3(vec3f(3.5 * cos(turn), 3.5 * sin(turn), 0.7 * r + f32(id)), 53u)
          * smoothstep(0.25, 0.7, r)
          * weight;
    }
  }
  out.grain /= max(weighed, 1e-6);
  return out;
}

/// The weather over `spot`, a unit vector in the field's own turning frame:
/// its `Row`, and the ice cloud over it, 0 to 1.
struct Regime {
  row: Row,
  ice: f32,
}

fn regimeAt(spot: vec3f) -> Regime {
  let n0 = noise3(spot * MAP_WAVES.x + 11.3, 61u);
  let n1 = noise3(spot.zxy * MAP_WAVES.y + 3.7, 62u);
  let n2 = noise3(spot * MAP_WAVES.z, 63u);
  let n3 = noise3(spot.zxy * MAP_WAVES.w, 64u);
  // The belts wander with the widest noise, so none is a ruled parallel.
  let lat = asin(clamp(spot.y, -1.0, 1.0)) + 0.12 * n0 + 0.03 * n2;
  let absLat = abs(lat);
  let itcz = bell(lat, 6.0, 5.0);
  let track = bell(absLat, 50.0, 13.0);
  let polar = smoothstep(60.0 * DEGREE, 74.0 * DEGREE, absLat);

  // The clear belts' sky, which every other regime is laid over in turn.
  var sky = Row(vec4f(0.2 * n2 - 0.45, 0.9, 0.0, 1.0), vec2f(1000.0, 2600.0));
  // Mid-latitude fair weather: fields of cumulus in patches.
  sky =
    lay(
      sky,
      Row(
        vec4f(0.35 * n1 + 0.25 * n2 + 0.1 * n3 + 0.05, 0.9, 0.0, 1.0),
        vec2f(1100.0, 3200.0),
      ),
      track,
    );
  // Trade cumulus, clumped into flowers and arcs.
  sky =
    lay(
      sky,
      Row(
        vec4f(0.3 * n2 + 0.22 * n3 - 0.05, 0.8, 0.0, 1.0),
        vec2f(650.0, 2100.0),
      ),
      bell(absLat, 15.0, 8.0),
    );
  // Stratocumulus decks in the subtropics and over the polar seas.
  sky =
    lay(
      sky,
      Row(
        vec4f(0.15 * n3 + 0.1 * n2 + 0.15, 0.75, 0.3, 1.5),
        vec2f(700.0, 1600.0),
      ),
      max(
        bell(absLat, 30.0, 11.0) * smoothstep(0.05, 0.3, n1),
        polar * smoothstep(-0.35, 0.15, n1 + 0.5 * n2),
      ),
    );

  var ice = 0.6 * track * smoothstep(0.0, 0.5, 0.6 * n1 - 0.5 * n0 + 0.1);
  if (track > 0.03) {
    let storm = stormsOver(spot, vec2f(0.03 * n2, 0.02 * n3 + 0.02 * n1));
    // The cyclones thin out toward the edge of their track.
    let tracked = smoothstep(0.03, 0.15, track);
    let front = storm.front * tracked;
    // The cold air behind a front breaks into cumulus, with clear air
    // between its fields.
    sky =
      lay(
        sky,
        Row(vec4f(0.2 * n3 - 0.2, 0.9, 0.0, 1.0), vec2f(800.0, 2600.0)),
        storm.cold * tracked * smoothstep(-0.25, 0.2, n3),
      );
    // The band comes in out of clear air along its streaks, so its edge is
    // ragged; a weak front, and a front's tail, breaks into cumulus; it thins
    // to a veil toward its feathered side. Whole before the band's cloud
    // begins, so nothing of the sky under it shows in its edge.
    sky =
      lay(
        sky,
        Row(
          vec4f(
            mix(-0.45, 0.5, smoothstep(0.03, 0.5, front))
              + 0.45 * storm.grain
              + 0.2 * n3
              + 0.1 * n2,
            mix(0.9, 0.3, smoothstep(0.2, 0.7, front)),
            0.6,
            front * front * (0.9 * storm.grain + 1.5),
          ),
          vec2f(900.0, 6000.0 * front + 2500.0),
        ),
        smoothstep(0.0, 0.04, front),
      );
    ice = max(ice, storm.shield * tracked * (0.5 * storm.grain + 0.6));
  }

  // Deep convection in clusters along the ITCZ, each under its anvil.
  let convecting = 0.7 * n2 + 0.3 * n3 + 0.15 * n1;
  let deep = itcz * smoothstep(-0.05, 0.3, convecting);
  sky =
    lay(
      sky,
      Row(
        vec4f(0.5 * deep - 0.1, 0.55, 0.0, max(deep, 1.0)),
        vec2f(700.0, HIGHEST_TOP - 500.0),
      ),
      deep,
    );
  ice = max(ice, 0.9 * itcz * smoothstep(-0.25, 0.15, convecting));
  return Regime(sky, ice);
}

/// The unit way from the planet's centre through texel `at` of cube face
/// `face`, as a cube map's sampling reads it.
fn cubeWay(face: u32, at: vec2u, size: u32) -> vec3f {
  let uv = (vec2f(at) + 0.5) / f32(size) * 2.0 - 1.0;
  var way: vec3f;
  switch face {
    case 0u: {
      way = vec3f(1.0, -uv.y, -uv.x);
    }
    case 1u: {
      way = vec3f(-1.0, -uv.y, uv.x);
    }
    case 2u: {
      way = vec3f(uv.x, 1.0, uv.y);
    }
    case 3u: {
      way = vec3f(uv.x, -1.0, -uv.y);
    }
    case 4u: {
      way = vec3f(uv.x, -uv.y, 1.0);
    }
    default: {
      way = vec3f(-uv.x, -uv.y, -1.0);
    }
  }
  return normalize(way);
}

@compute @workgroup_size(8, 8, 1)
fn bakeWeather(@builtin(global_invocation_id) id: vec3u) {
  let size = weatherBake.size;
  if (id.x >= size || id.y >= size || id.z >= 6u) {
    return;
  }
  let way = cubeWay(id.z, id.xy, size);
  // Into the field's own frame, which drifts east about the pole.
  let c = weatherBake.drift.x;
  let s = weatherBake.drift.y;
  let spot = vec3f(c * way.x - s * way.z, way.y, s * way.x + c * way.z);
  let regime = regimeAt(spot);
  // Stretch the fields along the belts. Bend the axes on the sphere
  // before sampling so a front curves across cube boundaries.
  let drift =
    vec3f(
      noise3(spot * 14.0, 61u),
      noise3(spot * 17.0, 62u),
      noise3(spot * 13.0, 63u),
    );
  let curled = spot + 0.023 * drift;
  let front =
    noise3(curled * vec3f(0.65, 1.65, 0.75) * LUMP_WAVES.y + 2.3, 66u);
  let cells = noise3(curled * LUMP_WAVES.x + 5.1, 65u);
  let lump = clamp(0.5 + 0.53 * front + 0.33 * cells, 0.0, 1.0);
  textureStore(amounts, id.xy, id.z, regime.row.cover);
  textureStore(layers, id.xy, id.z, vec4f(regime.row.layer, regime.ice, lump));
}
