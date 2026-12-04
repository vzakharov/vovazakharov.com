// The heaps: cumulus as balls scattered through the shell around the planet,
// one point to a lattice cell, each a heap where the sphere at the sea's
// radius cuts it and its own number is under the weather's cover. No noise
// tile repeats across a field of them, so near cloud breaks into separate
// heaps however far the field runs, and from far, where a heap is under a
// pixel, the field is their mean.

import package::gpu::shared::shader::hash::{mix32, pointHash, unitOf};
import package::island::shared::frame::frame_block::PLANET_RADIUS;
import super::clouds_block::clouds;

/// Metres between the points of the two scatters: the clusters and the
/// heaps that crowd into them.
const CLUSTER_SPAN = 9000.0;
const HEAP_SPAN = 3800.0;

/// The heaps over one point, and how they read from where they are seen.
struct Heaps {
  /// The tallest heap's rise over the point, 0 between heaps, 1 at a crown.
  rise: f32,
  /// What the weather lays between the heaps, as much as a heap's rise.
  lift: f32,
  /// The mean of the cover the heaps make, for where they are under a pixel.
  mean: f32,
  /// How well a heap is told apart there: 1 near, 0 where under a pixel.
  told: f32,
}

/// The rise of the tallest ball of one scatter the sphere through `at` cuts,
/// `at` on it in lattice cells, each ball there only where its own number is
/// under `cover`, the wider and the taller for a larger one. A ball reaches
/// half a cell at most, so it lies in the two cells nearest along each axis.
fn scatterRise(at: vec3f, cover: f32, salt: u32) -> f32 {
  if (cover <= 0.0) {
    return 0.0;
  }
  let cell = vec3i(floor(at));
  let side = vec3i(fract(at) >= vec3f(0.5)) - vec3i(1);
  var rise = 0.0;
  for (var k = 0u; k < 8u; k++) {
    let other = cell + side + vec3i(vec3u(k, k >> 1u, k >> 2u) & vec3u(1u));
    let word = pointHash(other, salt);
    let own = unitOf(mix32(word ^ 0x68e31da4u));
    if (own >= cover) {
      continue;
    }
    let second = mix32(word);
    let point =
      vec3f(other)
        + vec3f(unitOf(word), unitOf(second), unitOf(mix32(second)));
    let reach = mix(0.35, 0.5, own);
    let off = point - at;
    let tall = mix(0.4, 1.0, own / cover);
    rise = max(rise, tall * (1.0 - dot(off, off) / (reach * reach)));
  }
  return rise;
}

/// What share of the sky one scatter's balls cut at `cover`: their mean
/// area a cell, `cover` of them standing, each the wider as it is later.
fn scatterShare(cover: f32) -> f32 {
  return cover * (0.18 + 0.12 * cover);
}

/// The heaps over the unit direction `way` from the planet's centre, drifted
/// with the wind, under the weather's `amount` and `flat`ness, a texel of the
/// frame spanning `footprint` metres there.
fn heapsAt(way: vec3f, amount: f32, flat: f32, footprint: f32) -> Heaps {
  let cover = smoothstep(-0.7, 0.3, amount);
  let lift = 0.6 * flat * cover;
  // The clusters show as heaps of their own only where the sky is near full.
  let clusterShown = smoothstep(0.6, 1.0, cover);
  let share =
    scatterShare(cover) * clusterShown + scatterShare(0.6 * cover);
  // A heap's rim, where it is all but flat, is under a pixel from as far
  // as its mean is read.
  let open = exp(-0.8 * share);
  let gaps = smoothstep(0.0, 0.35, lift - 0.1);
  let mean = 1.0 - open + open * gaps;
  let told = 1.0 - smoothstep(HEAP_SPAN / 6.0, HEAP_SPAN / 2.0, footprint);
  if (told <= 0.0) {
    return Heaps(0.0, lift, mean, 0.0);
  }
  let clusters =
    scatterRise(way * (PLANET_RADIUS / CLUSTER_SPAN), cover, 0x2f6b91c5u);
  // Heaps crowd where a cluster stands, and thin out between them.
  let crowd = clamp(cover * (0.4 + 1.2 * max(clusters, 0.0)), 0.0, 1.0);
  let heaps = scatterRise(way * (PLANET_RADIUS / HEAP_SPAN), crowd, 0x91d4a3e7u);
  return Heaps(max(heaps, clusters * clusterShown), lift, mean, told);
}

/// The point `about` the eye, drifted with the wind, as a unit direction
/// from the planet's centre.
fn driftedWay(about: vec3f) -> vec3f {
  return normalize(clouds.drifted.xyz + about);
}
