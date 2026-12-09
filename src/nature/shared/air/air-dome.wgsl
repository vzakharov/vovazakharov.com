// How the tables drawn round the eye are laid out. Across: the turn away from
// the sun's bearing, zero to half a circle — the other half mirrors it — and
// packed toward the sun. Up: the angle from straight up, in two halves that
// meet at the horizon and are each packed toward it — the lower from the
// horizon to straight down, the upper from the horizon to straight up or, for
// an eye above the air, only as far as the air reaches. So the rows follow the
// horizon whatever the eye's height, and an orbit's thin limb gets half of
// them.

import super::air_medium::AIR_TOP;
import super::air_shell::{AIR_PI, amongTexels, horizonAngle};

/// The angles from straight up, seen from `height`, of the horizon and of the
/// highest ray that still meets the air.
fn domeEdges(ground: f32, height: f32) -> vec2f {
  let above = max(height - AIR_TOP, 0.0);
  let top =
    select(
      0.0,
      0.5 * AIR_PI + atan2(
        sqrt(above * (2.0 * ground + height + AIR_TOP)),
        ground + AIR_TOP,
      ),
      above > 0.0,
    );
  return vec2f(horizonAngle(ground, height), top);
}

/// Whether a ray at `cosine` to up belongs to the lower half: the one that
/// ends on the ground.
fn domeDown(ground: f32, height: f32, cosine: f32) -> bool {
  return acos(clamp(cosine, -1.0, 1.0)) > horizonAngle(ground, height);
}

/// A ray the table holds: its angle from straight up, its turn from the sun's
/// bearing, and whether it is of the lower half.
struct DomeRay {
  angle: f32,
  turn: f32,
  down: bool,
}

/// The ray at texel `at` of a table `size` texels across and up.
fn domeRay(ground: f32, height: f32, at: vec2u, size: vec2u) -> DomeRay {
  let edges = domeEdges(ground, height);
  let half = size.y / 2u;
  let across = f32(at.x) / f32(size.x - 1u);
  let turn = AIR_PI * across * across;
  if (at.y < half) {
    let off = f32(half - 1u - at.y) / f32(half - 1u);
    return DomeRay(edges.x + off * off * (AIR_PI - edges.x), turn, true);
  }
  let off = f32(at.y - half) / f32(half - 1u);
  return DomeRay(edges.x - off * off * (edges.x - edges.y), turn, false);
}

/// Where a ray at `cosine` to up and `turn` from the sun's bearing falls in a
/// table `size` texels across and up.
fn domeSpot(
  ground: f32,
  height: f32,
  cosine: f32,
  turn: f32,
  size: vec2f,
) -> vec2f {
  let edges = domeEdges(ground, height);
  let angle = acos(clamp(cosine, -1.0, 1.0));
  let half = 0.5 * size.y;
  let across = amongTexels(sqrt(turn / AIR_PI), size.x);
  if (angle > edges.x) {
    let off = sqrt(clamp((angle - edges.x) / (AIR_PI - edges.x), 0.0, 1.0));
    return vec2f(across, (half - 0.5 - off * (half - 1.0)) / size.y);
  }
  let off =
    sqrt(clamp((edges.x - angle) / max(edges.x - edges.y, 1e-6), 0.0, 1.0));
  return vec2f(across, (half + 0.5 + off * (half - 1.0)) / size.y);
}

/// The cosine between the sun and a ray at `angle` from up and `turn` from the
/// sun's bearing, the sun at `lift`'s cosine to up.
fn domeToSun(angle: f32, turn: f32, lift: f32) -> f32 {
  return
    cos(angle) * lift + sin(angle)
      * sqrt(max(1.0 - lift * lift, 0.0))
      * cos(turn);
}
