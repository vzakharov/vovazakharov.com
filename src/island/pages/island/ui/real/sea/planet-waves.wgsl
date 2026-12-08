// The wave maps laid on a sphere. Each map is a flat tile, and a sphere takes
// no flat tiling without a seam or a pole, so the maps are laid three times,
// once square to each of the planet's axes, and a point takes each laying by
// how squarely its surface faces that axis. A laying is a function of the
// point's place on the planet alone, so the same water shows the same wave to
// every eye; where two layings meet, the sea is the mean of two seas.

import package::gpu::shared::shader::hash::{cellHash, mix32, unitOf};
import package::nature::shared::sea::sea_tables::{CASCADES, SIDES};
import package::nature::shared::seaface::sea_lobes::Waves;
import super::sea_block::{sea, waveSampler, slopeMap, momentMap};
import super::swell_patches::{PATCH_SALT, PATCH_SKEW, PATCH_REPEAT};

/// How sharply a point takes the laying it faces most squarely.
const PLANE_SHARPNESS = 8.0;
/// A laying with less of a point than this has none: most of the sea reads
/// one laying, and none is read for a share nobody could see.
const PLANE_LEAST = 0.02;

/// What each axis's laying has of a surface facing `normal`; they sum to 1.
fn planeShares(normal: vec3f) -> vec3f {
  let facing = pow(abs(normal), vec3f(PLANE_SHARPNESS));
  let kept =
    max(facing / (facing.x + facing.y + facing.z) - PLANE_LEAST, vec3f(0.0));
  return kept / (kept.x + kept.y + kept.z);
}

/// One read of a cascade's maps over a footprint: in `slope` the mean slopes
/// along the plan's two axes, then the two parts of the squeeze; in `spread`
/// the slopes' variances about that mean and their covariance.
struct WaveRead {
  slope: vec4f,
  spread: vec3f,
}

/// Cascade `cascade` at `at` on its tile, over the footprint `dx`, `dy`.
fn waveRead(at: vec2f, cascade: u32, dx: vec2f, dy: vec2f) -> WaveRead {
  let slope = textureSampleGrad(slopeMap, waveSampler, at, cascade, dx, dy);
  let moment =
    textureSampleGrad(momentMap, waveSampler, at, cascade, dx, dy).xyz;
  let spread =
    max(
      moment - vec3f(slope.x * slope.x, slope.y * slope.y, slope.x * slope.y),
      vec3f(0.0, 0.0, -1.0),
    );
  return WaveRead(slope, spread);
}

/// A corner's weight below this is no weight: most of the sea reads one or
/// two corners, not three.
const PATCH_LEAST = 0.2;

/// The swell's cascade at `at` on its tile, read in patches: `corner` is the
/// point in the patch lattice's skewed frame. Each corner of the triangle
/// round the point reads the tile at an offset of its own, and the three
/// blend with weights whose squares sum to 1. The patches read independent
/// stretches of one sea, so that blend has the sea's own variance: the mean
/// slopes add by the weights and the spreads by the weights' squares, and the
/// glitter keeps its width wherever a footprint falls.
fn swellRead(corner: vec2f, at: vec2f, dx: vec2f, dy: vec2f) -> WaveRead {
  let base = vec2i(floor(corner));
  let f = fract(corner);
  let rest = 1.0 - f.x - f.y;
  var corners: array<vec2i, 3>;
  var near: vec3f;
  if (rest > 0.0) {
    near = vec3f(rest, f.y, f.x);
    corners = array(base, base + vec2i(0, 1), base + vec2i(1, 0));
  } else {
    near = vec3f(-rest, 1.0 - f.y, 1.0 - f.x);
    corners = array(base + vec2i(1, 1), base + vec2i(1, 0), base + vec2i(0, 1));
  }
  // The nearest corner's barycentric weight is at least a third, so one
  // weight always survives the cut.
  let kept = max(near - PATCH_LEAST, vec3f(0.0));
  let weights = kept / length(kept);
  var swell = WaveRead(vec4f(0.0), vec3f(0.0));
  for (var k = 0u; k < 3u; k++) {
    let weight = weights[k];
    if (weight <= 0.0) {
      continue;
    }
    let wrapped = (corners[k] % PATCH_REPEAT + PATCH_REPEAT) % PATCH_REPEAT;
    let word = cellHash(wrapped, PATCH_SALT);
    let offset = vec2f(unitOf(word), unitOf(mix32(word)));
    let stretch = waveRead(at + offset, 0u, dx, dy);
    swell.slope += weight * stretch.slope;
    swell.spread += weight * weight * stretch.spread;
  }
  return swell;
}

/// The wind's waves at `place`, metres about the eye, on a surface facing
/// `normal`, filtered over the pixel's footprint `across` and `down` the
/// screen. The slopes come back in the frame of `beside` and `before`, two
/// level directions there square to each other and to `normal`: x along the
/// first, z along the second.
fn wavesOn(
  place: vec3f,
  normal: vec3f,
  beside: vec3f,
  before: vec3f,
  across: vec3f,
  down: vec3f,
) -> Waves {
  var waves: Waves;
  let shares = planeShares(normal);
  for (var axis = 0u; axis < 3u; axis++) {
    let share = shares[axis];
    if (share <= 0.0) {
      continue;
    }
    // The laying's plan: the two axes after this one, in turn.
    let u = (axis + 1u) % 3u;
    let v = (axis + 2u) % 3u;
    let plan = vec2f(place[u], place[v]);
    // A height that varies over the plan rises along the surface by its
    // gradient's level part: these take a plan gradient to the lobes' frame.
    let toBeside = vec2f(beside[u], beside[v]);
    let toBefore = vec2f(before[u], before[v]);
    let corner = sea.patchAnchor[axis].xy + PATCH_SKEW * plan;
    for (var i = 0u; i < CASCADES; i++) {
      let at = (vec2f(sea.anchor[i][u], sea.anchor[i][v]) + plan) / SIDES[i];
      let dx = vec2f(across[u], across[v]) / SIDES[i];
      let dy = vec2f(down[u], down[v]) / SIDES[i];
      var got: WaveRead;
      if (i == 0u) {
        got = swellRead(corner, at, dx, dy);
      } else {
        got = waveRead(at, i, dx, dy);
      }
      let slope = got.slope;
      let spread = got.spread;
      let spreadBeside =
        vec2f(
          spread.x * toBeside.x + spread.z * toBeside.y,
          spread.z * toBeside.x + spread.y * toBeside.y,
        );
      let spreadBefore =
        vec2f(
          spread.x * toBefore.x + spread.z * toBefore.y,
          spread.z * toBefore.x + spread.y * toBefore.y,
        );
      waves.slope +=
        share * vec2f(dot(toBeside, slope.xy), dot(toBefore, slope.xy));
      waves.squeeze += share * (slope.z + slope.w);
      waves.spread +=
        share * vec3f(
          dot(toBeside, spreadBeside),
          dot(toBefore, spreadBefore),
          dot(toBeside, spreadBefore),
        );
    }
  }
  // Each map's variances are clamped apart from its covariance, so the three
  // are held to what some spread of slopes could have.
  let bound = sqrt(max(waves.spread.x * waves.spread.y, 0.0));
  waves.spread.z = clamp(waves.spread.z, -bound, bound);
  return waves;
}
