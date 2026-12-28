// Generated from clouds-heaps.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { HASH, wgsl } from '@/gpu/shared/shader';

import { FRAME_BLOCK } from '@/island/shared/frame';

import { CLOUDS_BLOCK } from './clouds-block.shader.generated';
import { CLOUDS_NUMBERS } from './clouds-numbers';

export const CLOUDS_HEAPS = wgsl(
  'island/pages/island/real-painter/clouds/field/ui/clouds-heaps',
  /* wgsl */ `
/// Metres between the points of the three scatters: the clusters, the large
/// heaps that crowd into them, and the many small ones among those.
const CLUSTER_SPAN = 9000.0;
const HEAP_SPAN = 2600.0;
const SMALL_SPAN = 1100.0;
/// A heap's height over its width's half, at the most.
const HEAP_ASPECT = 0.7;
/// How far, metres, a heap's outline is pushed aside at the most: about a
/// quarter of a large heap's reach, so it dents a heap rather than moving it.
const HEAP_BEND = 400.0;

/// Each scatter's balls: the least and the most a ball reaches, in cells, and
/// how tall the least and the most of them stand over their reach. Most are
/// near the least, and only the widest stand as tall as they are wide.
const CLUSTER_SIZES = vec4f(0.15, 0.3, 0.8, 1.2);
const HEAP_SIZES = vec4f(0.25, 0.5, 0.5, 1.3);
const SMALL_SIZES = vec4f(0.3, 0.5, 0.6, 1.0);
/// Metres the least of the heaps reaches, standing whole.
const HEAP_LEAST_REACH = SMALL_SIZES.x * SMALL_SPAN;
/// How round each scatter's domes are, as the power their section is raised
/// to: under a ball's half, so a rim leans rather than standing as a wall,
/// and fullest for the small heaps, which would otherwise draw as lenses.
const HEAP_ROUND = 0.7;
const SMALL_ROUND = 0.35;
/// The share of a congestus's rise a heap standing in it adds to its own: the
/// congestus has no surface of its own, only taller heaps.
const HEAP_SHOULDER = 0.5;
/// Metres over its base a congestus may lift the layer's ceiling to.
const CONGESTUS_DEPTH = 4500.0;
/// Metres a street of heaps runs along the wind and lies from the next across
/// it, on the mean.
const STREET_LENGTH = 60000.0;
const STREET_SPACING = 8000.0;
/// The share of the sky the clusters' and the large heaps' balls cut when
/// every one stands: the mean volume of a ball, a cell holding one.
const CLUSTER_SHARE = 0.039;
const HEAP_SHARE = 0.18;

/// \`x\` as it is up to \`knee\`, and past it bending toward \`top\`, which it
/// nears but never reaches; its slope is 1 at the knee, so no crease shows.
fn softTop(x: f32, knee: f32, top: f32) -> f32 {
  let over = max(x - knee, 0.0);
  let room = top - knee;
  return min(x, knee) + room * over / (room + over);
}

/// The heaps over one point, and how they read from where they are seen.
struct Heaps {
  /// How high the tallest heap stands over its base at the point, metres:
  /// below 0 off every heap, by as far as the nearest one's dome would fall
  /// on, so its outline is where this crosses 0.
  rise: f32,
  /// Growth of a connected bank beneath the individual domes, 0 to 1.
  lift: f32,
  /// How much of the sky the heaps hide, for where they are under a pixel:
  /// the sky shows between them as \`exp(-share)\`.
  share: f32,
  /// How well a heap is told apart there: 1 near, 0 where under a pixel.
  told: f32,
  /// Metres a ray may go from the point before it reaches any heap.
  clear: f32,
  /// Metres over the base a congestus lifts the layer's ceiling to over the
  /// point: 0 where none stands.
  roof: f32,
}

/// The highest a heap may stand over a layer from \`base\` to \`ceil\` under the
/// weather's \`amount\`: no higher than its ceiling where no congestus can.
fn heapsTop(base: f32, ceil: f32, amount: f32) -> f32 {
  return select(ceil, max(ceil, base + CONGESTUS_DEPTH), amount > -0.6);
}

/// Metres a heap's outline is drawn over, a texel of the frame spanning
/// \`footprint\` metres there.
fn heapOutline(footprint: f32) -> f32 {
  return max(100.0, 2.0 * footprint);
}

/// How far over a ball's own number the field that lets it stand must be for
/// it to stand whole: under that the ball is smaller, so where the field
/// falls across a heap the heap shrinks toward its edge rather than being cut
/// off there in a wall from its base to its top.
const HEAP_GROWTH = 0.12;

/// How far a ball numbered \`own\` has grown under a field \`stands\`: across a
/// band centred on the threshold, so the field's mean cover is what it would
/// be with every ball whole or gone, and narrowed toward an empty field so
/// that none grows where nothing stands.
fn grownBy(stands: f32, own: f32) -> f32 {
  let band = clamp(stands, 1e-4, 0.5 * HEAP_GROWTH);
  return smoothstep(-band, band, stands - own);
}

/// One scatter's balls the sphere through \`at\` cuts, \`at\` on it in lattice
/// cells, sized by \`sizes\` as \`HEAP_SIZES\` is and domed as \`round\` says. A
/// ball stands by how far its own number is under \`stands\`, or under
/// \`ring.x\` where a share \`ring.y\` of a ring stands at \`at\`: x the tallest
/// rise of a standing ball, cells, falling on below 0 past its outline, as
/// far as the block's walls let it; y how far, in cells, \`at\` may move before
/// it reaches any ball whose number is under \`bound\`, 0 inside one; z how
/// deep inside the deepest ball under \`cover\` it is, 1 at a centre; w how far
/// it is from the nearest standing ball, over that ball's reach.
/// A ball reaches half a cell at most, so it lies in the two cells nearest
/// along each axis, and any other is as far as \`at\` is from that block's
/// walls, less half a cell.
/// The point stands \`over.x\` cells over the base, and the cloud a ball raises
/// stands at most \`over.y\` times the ball's tallest rise and \`over.z\` more: a
/// point higher than that over a ball is as clear of it as it is high.
fn scatter(
  at: vec3f,
  cover: f32,
  stands: f32,
  ring: vec2f,
  bound: f32,
  over: vec3f,
  sizes: vec4f,
  round: f32,
  salt: u32,
) -> vec4f {
  let cell = vec3i(floor(at));
  let side = vec3i(fract(at) >= vec3f(0.5)) - vec3i(1);
  let corner = vec3f(cell + side);
  let walls = min(at - corner, corner + 2.0 - at);
  var rise = -1.0;
  var within = 0.0;
  var clear =
    max(
      min(walls.x, min(walls.y, walls.z)) - 0.5,
      over.x - over.y * sizes.w * sizes.y - over.z,
    );
  // No ball reaches over half a cell, so one past two of its reaches is as
  // far as any the block's walls leave out.
  var nearest = 2.0;
  // Past its threshold a ball still grows, by half of \`HEAP_GROWTH\`.
  let growth = 0.5 * HEAP_GROWTH;
  let widest = max(max(bound, cover), max(stands, ring.x)) + growth;
  if (widest <= growth) {
    return vec4f(0.0, clear, 0.0, nearest);
  }
  for (var k = 0u; k < 8u; k++) {
    let other = cell + side + vec3i(vec3u(k, k >> 1u, k >> 2u) & vec3u(1u));
    let word = pointHash(other, salt);
    let own = unitOf(mix32(word ^ 0x68e31da4u));
    if (own >= widest) {
      continue;
    }
    let second = mix32(word);
    let point =
      vec3f(other) + vec3f(unitOf(word), unitOf(second), unitOf(mix32(second)));
    let size = unitOf(mix32(word ^ 0x3c1b5e27u));
    let reach = mix(sizes.x, sizes.y, size * size);
    let away = length(point - at);
    let tall = mix(sizes.z, sizes.w, size);
    if (own < bound + growth) {
      clear =
        min(clear, max(away - reach, over.x - over.y * tall * reach - over.z));
    }
    let section = 1.0 - (away * away) / (reach * reach);
    let inside = max(section, 0.0);
    if (own < cover) {
      within = max(within, inside);
    }
    // Its height grows with how far it stands and its reach with the root of
    // that, so its dome keeps its shape as it grows.
    let grown = max(grownBy(stands, own), ring.y * grownBy(ring.x, own));
    if (grown > 0.0) {
      // The grown reach, squared.
      let squared = reach * reach * grown;
      nearest = min(nearest, away * inverseSqrt(squared));
      let cut = 1.0 - (away * away) / squared;
      rise =
        max(
          rise,
          tall
            * reach
            * grown
            * select(pow(max(cut, 0.0), round), cut, cut < 0.0),
        );
    }
  }
  return vec4f(rise, max(clear, 0.0), within, nearest);
}

/// The heaps over the unit direction \`way\` from the planet's centre, drifted
/// with the wind, their outlines pushed \`bend\` metres aside, under the
/// weather's \`amount\`, \`flat\`ness and \`lump\`, a texel of the frame spanning
/// \`footprint\` metres there; \`clear\` is measured from \`above\` metres over
/// the base.
fn heapsAt(
  way: vec3f,
  bend: vec3f,
  amount: f32,
  flat: f32,
  lump: f32,
  footprint: f32,
  above: f32,
) -> Heaps {
  let cover = smoothstep(-0.7, 0.3, amount);
  // Even in the trades, neighbouring towers share a base in a damp
  // updraft. Only isolated heaps stand in the gaps. A flat layer can
  // spread across the gaps too.
  let gathering =
    mix(smoothstep(0.16, 0.84, lump), 1.0, smoothstep(0.25, 0.55, amount));
  let bank = smoothstep(0.46, 1.03, lump + 0.64 * amount);
  let sheet = 2.0 * flat * smoothstep(-0.2, 0.3, amount) * gathering;
  let lift = max(bank * smoothstep(0.12, 0.7, cover), min(sheet, 1.0));
  // Every cluster gathers heaps about it; some stand as a congestus of their
  // own in any sky with heaps in it, and all of them where it is near full.
  let clusterShown =
    mix(0.15, 1.0, smoothstep(0.6, 1.0, cover))
      * smoothstep(0.1, 0.4, cover)
      * smoothstep(0.22, 0.84, gathering);
  // Heaps crowd into the clusters and thin out between them, and the wide
  // lumps of the weather gather the clusters into fields and thinner lanes.
  let centre = way * PLANET_RADIUS;
  // Heaps line up in streets along the wind, thinning between them, the
  // more so as the sky fills: the crests of a noise drawn out along the wind.
  let along = normalize(CLOUDS_WIND);
  let across = normalize(cross(along, vec3f(0.0, 1.0, 0.0)));
  let blurred = max(log2(footprint * SHAPE_TEXELS / STREET_SPACING), 0.0);
  let street =
    textureSampleLevel(
      shapeMap,
      cloudSampler,
      vec3f(
        dot(centre, along) / STREET_LENGTH,
        dot(centre, across) / STREET_SPACING,
        dot(centre, cross(along, across)) / STREET_SPACING,
      ),
      blurred,
    ).g;
  let between = mix(0.5, 0.9, smoothstep(0.3, 0.7, cover));
  // Where a texel of the noise is wider than a street, its mean: the noise's
  // filtered value keeps to its middle, which would thin nothing.
  let thinned =
    mix(
      smoothstep(0.2, 0.6, abs(2.0 * street - 1.0)),
      0.55,
      smoothstep(1.0, 3.0, blurred),
    );
  let lanes = 1.0 - between * thinned;
  // The lumps' low quarter leaves the sky clear of heaps and their top fills
  // it, with a wide ramp between, so fields keep soft rims and open lanes.
  let lumped = 2.25 * gathering * gathering * lanes;
  // Under a full field cover and lump both pin at their tops, crowding a wide
  // patch alike, a carpet; past a knee the crowd bends toward a ceiling, so
  // the heaps between the clusters stay apart, and a thin sky is left as is.
  let crowded = softTop(cover * lumped, 0.6, 1.2);
  let most = clamp(1.6 * crowded, 0.0, 1.0);
  let crowdMean = clamp(crowded * (0.5 + 0.4 * cover), 0.0, 1.0);
  let share = HEAP_SHARE * crowdMean + CLUSTER_SHARE * clusterShown;
  let told = 1.0 - smoothstep(HEAP_SPAN / 6.0, HEAP_SPAN / 3.0, footprint);
  if (told <= 0.0) {
    return Heaps(0.0, lift, share, 0.0, 0.0, 0.0);
  }
  // How high the cloud may stand over a heap: its dome raised by the weather
  // flattening the tops, and its outline drawn past that.
  let raised = HEAP_ASPECT * (1.0 + 3.0 * flat);
  let outline = 0.5 * heapOutline(footprint);
  // A congestus has no surface of its own: over it stand its tallest heaps,
  // each on its shoulders.
  let tallest = raised * HEAP_SPAN * HEAP_SIZES.y * HEAP_SIZES.w;
  // The clusters bent as the heaps are, so no congestus stands as a disc.
  let bent = centre + bend;
  let clusters =
    scatter(
      bent / CLUSTER_SPAN,
      cover,
      clusterShown,
      vec2f(0.0),
      clusterShown,
      vec3f(
        above / CLUSTER_SPAN,
        raised * HEAP_SHOULDER,
        (tallest + outline) / CLUSTER_SPAN,
      ),
      CLUSTER_SIZES,
      HEAP_ROUND,
      0x2f6b91c5u,
    );
  // A congestus is a pile of towers on a shared base: the large heaps crowd
  // whole inside one, each standing taller as it does.
  let congestusRise = HEAP_ASPECT * clusters.x * CLUSTER_SPAN;
  let congestus = max(congestusRise, 0.0);
  let crowd =
    mix(
      clamp(
        crowded * mix(0.5, 1.6, smoothstep(0.0, 0.6, clusters.z)),
        0.0,
        1.0,
      ),
      1.0,
      smoothstep(0.0, 300.0, congestus),
    );
  let heaps =
    scatter(
      bent / HEAP_SPAN,
      crowd,
      crowd,
      vec2f(0.0),
      most,
      vec3f(above, raised * HEAP_SPAN, outline) / HEAP_SPAN,
      HEAP_SIZES,
      HEAP_ROUND,
      0x91d4a3e7u,
    );
  // The small heaps crowd in a ring about each large one's rim, welded on as
  // its lobes, so a heap's outline is a clover rather than a disc however far
  // it is seen from; a quarter of them stand loose. The ring is narrower than
  // a small heap, so it sets how far a small heap grows, never whether it
  // stands at all.
  let rim =
    smoothstep(0.6, 1.0, heaps.w) * (1.0 - smoothstep(1.0, 1.4, heaps.w));
  let loose = clamp(0.25 * crowded, 0.0, 1.0);
  let ringed = clamp(2.75 * crowded, 0.0, 1.0);
  let small =
    scatter(
      bent / SMALL_SPAN,
      loose,
      loose,
      vec2f(ringed, rim),
      ringed,
      vec3f(above, raised * SMALL_SPAN, outline) / SMALL_SPAN,
      SMALL_SIZES,
      SMALL_ROUND,
      0x5e0c27b3u,
    );
  // The crowd changes along a ray, so the clear stretch is measured to every
  // ball the most it can be lets stand.
  var clear = min(heaps.y * HEAP_SPAN, small.y * SMALL_SPAN);
  if (clusterShown > 0.0) {
    clear = min(clear, clusters.y * CLUSTER_SPAN);
  }
  // Where the weather fills between the heaps, no stretch is known clear.
  clear = select(clear, 0.0, lift > 0.0);
  // The small heaps go once they are a few pixels wide, as lobes on the
  // large ones' outlines; what they leave is too little to stand in the mean.
  let smallTold =
    1.0 - smoothstep(SMALL_SPAN / 4.0, 0.8 * SMALL_SPAN, footprint);
  // Each heap in a congestus stands on its shoulders by its own size, so the
  // tops differ heap by heap and the outline stays the heaps' union.
  let towers =
    HEAP_ASPECT * heaps.x * HEAP_SPAN + HEAP_SHOULDER
      * congestus
      * smoothstep(0.0, 0.15, heaps.x);
  let lobes = mix(towers, HEAP_ASPECT * small.x * SMALL_SPAN, smallTold);
  let rise = max(towers, lobes) * mix(0.48, 1.0, gathering);
  // The ceiling lifts clear of a tall heap, so it rounds off under it rather
  // than spreading flat; under the layer's own depth it changes nothing.
  let roof = min(1.6 * rise, CONGESTUS_DEPTH);
  // Dry air eats into the rim along the same streets that group the
  // towers. The bend breaks up the rim on the scale of a single tower.
  // Keep the full bank for clear-step bounds and the unresolved field.
  let edge =
    smoothstep(-0.15, 0.53, lift + bend.y / HEAP_BEND + 0.72 * (street - 0.5));
  return Heaps(rise, lift * mix(1.0, edge, told), share, told, clear, roof);
}

/// The point \`about\` the eye, drifted with the wind, as a unit direction
/// from the planet's centre.
fn driftedWay(about: vec3f) -> vec3f {
  return normalize(clouds.drifted.xyz + deckTurned(about));
}
`,
  HASH,
  FRAME_BLOCK,
  CLOUDS_BLOCK,
  CLOUDS_NUMBERS,
);
