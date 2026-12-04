// The wave maps laid on a sphere. Each map is a flat tile, and a sphere takes
// no flat tiling without a seam or a pole, so the maps are laid three times,
// once square to each of the planet's axes, and a point takes each laying by
// how squarely its surface faces that axis. A laying is a function of the
// point's place on the planet alone, so the same water shows the same wave to
// every eye; where two layings meet, the sea is the mean of two seas.

import package::nature::shared::sea::sea_tables::{CASCADES, SIDES};
import package::nature::shared::seaface::sea_lobes::Waves;
import super::sea_block::{sea, waveSampler, slopeMap, momentMap};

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
    // A height that varies over the plan rises along the surface by its
    // gradient's level part: these take a plan gradient to the lobes' frame.
    let toBeside = vec2f(beside[u], beside[v]);
    let toBefore = vec2f(before[u], before[v]);
    for (var i = 0u; i < CASCADES; i++) {
      let at =
        (vec2f(sea.anchor[i][u], sea.anchor[i][v]) + vec2f(
          place[u],
          place[v],
        )) / SIDES[i];
      let dx = vec2f(across[u], across[v]) / SIDES[i];
      let dy = vec2f(down[u], down[v]) / SIDES[i];
      let slope = textureSampleGrad(slopeMap, waveSampler, at, i, dx, dy);
      let moment = textureSampleGrad(momentMap, waveSampler, at, i, dx, dy).xyz;
      let spread =
        max(
          moment - vec3f(
            slope.x * slope.x,
            slope.y * slope.y,
            slope.x * slope.y,
          ),
          vec3f(0.0, 0.0, -1.0),
        );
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
