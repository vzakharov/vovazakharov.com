// Generated from clouds-deck.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { CLOUDS_BLOCK } from './clouds-block.shader.generated';
import { CLOUDS_HEAPS } from './clouds-heaps.shader.generated';
import { CLOUDS_NUMBERS } from './clouds-numbers';

export const CLOUDS_DECK = wgsl(
  'island/pages/island/ui/real/clouds/clouds-deck',
  /* wgsl */ `
/// What a metre of the densest cloud takes out of a beam.
const DECK_EXTINCTION = 0.03;
/// How far, metres, the billows push a heap's surface out at the most: under
/// the knobs' own width, so a knob is a bulge rather than a hair.
const HEAP_BILLOWS = 180.0;

/// The weather over a point, as \`clouds-weather.wgsl\` bakes it.
struct Weather {
  /// How many heaps stand: none under -0.7, all over 0.3, and over 0 a
  /// sheet spreading between them.
  amount: f32,
  /// How far the billows move a heap's outline.
  fine: f32,
  /// How flat the tops are: 0 heaped by their cover, 1 one level.
  flat: f32,
  /// How much of a full cloud's water a metre holds.
  dense: f32,
  /// The bases' height and the highest tops', metres.
  base: f32,
  ceil: f32,
  /// The ice cloud overhead, 0 to 1.
  ice: f32,
  /// How much the weather gathers its heaps here, 0 to 1, in lumps some
  /// fifty kilometres across.
  lump: f32,
  /// How far the deck's noise is pushed aside here, metres, so the tiles it
  /// repeats in never line up into a lattice seen from far.
  warp: vec3f,
}

/// The volume \`map\`, \`texels\` a side, at the point \`about\` the eye on the
/// anchor \`which\`, stretched \`stretch\` times along each axis — whole times,
/// or the anchor's wrap would show — filtered over \`footprint\` metres. The
/// filter counts the stretch, or a far texel would read the volume as many
/// times finer as it is stretched, and the noise alias into a weave.
fn noiseOn(
  which: i32,
  about: vec3f,
  stretch: vec3f,
  footprint: f32,
  texels: f32,
  detail: bool,
) -> vec4f {
  let period = CLOUDS_PERIODS[which];
  let at = (clouds.anchor[which].xyz + about) / period * stretch;
  let most = max(stretch.x, max(stretch.y, stretch.z));
  let level = max(log2(footprint * texels * most / period), 0.0);
  if (detail) {
    return textureSampleLevel(detailMap, cloudSampler, at, level);
  }
  return textureSampleLevel(shapeMap, cloudSampler, at, level);
}

/// The weather over the point \`about\` the eye, \`way\` its unit direction from
/// the planet's centre, a texel of the frame spanning \`footprint\` metres
/// there: nothing finer than two of them is read, so no tiling noise beats
/// against the pixels seen from far.
fn weatherAt(about: vec3f, way: vec3f, footprint: f32) -> Weather {
  let amounts = textureSampleLevel(amountsMap, cloudSampler, way, 0.0);
  let layers = textureSampleLevel(layersMap, cloudSampler, way, 0.0);
  let held = 2.0 * footprint;
  // Bent at two scales: the wide one moves whole fields, the narrow one
  // breaks the rows within a field.
  let bend =
    noiseOn(
      CLOUDS_KIND,
      about,
      vec3f(7.0),
      max(2e4, held),
      SHAPE_TEXELS,
      false,
    );
  let kink =
    noiseOn(
      CLOUDS_KIND,
      about,
      vec3f(23.0),
      max(5e3, held),
      SHAPE_TEXELS,
      false,
    );
  let lumps =
    noiseOn(
      CLOUDS_KIND,
      about,
      vec3f(10.0),
      max(1e4, held),
      SHAPE_TEXELS,
      false,
    );
  // Lumps some fifty kilometres across go to their middle once a texel spans
  // a good share of one, where the filtered noise would no longer swing.
  let lump =
    mix(smoothstep(0.3, 0.7, lumps.b), 0.5, smoothstep(5e3, 2e4, footprint));
  return
    Weather(
      amounts.x,
      amounts.y,
      amounts.z,
      amounts.w,
      layers.x,
      layers.y,
      layers.z,
      lump,
      (bend.rgb - 0.5) * 50000.0 + (kink.gbr - 0.5) * 16000.0,
    );
}

/// The integral of \`smoothstep(0, 1, x)\` from 0 to \`x\`.
fn smoothArea(x: f32) -> f32 {
  let c = clamp(x, 0.0, 1.0);
  return c * c * c * (1.0 - 0.5 * c) + max(x - 1.0, 0.0);
}

/// \`smoothstep(0, width, x)\`'s mean over \`x\` from \`a\` to \`b\`.
fn rampMean(a: f32, b: f32, width: f32) -> f32 {
  let span = abs(b - a);
  if (span < 0.01 * width) {
    return smoothstep(0.0, width, 0.5 * (a + b));
  }
  return width * abs(smoothArea(b / width) - smoothArea(a / width)) / span;
}

/// How much of a cloud stands at the point \`about\` the eye and \`height\` over
/// the sea under \`weather\` and \`heaps\`, as a share of its full water: each
/// heap cut flat at its base and domed as high as it rises, its surface
/// pushed out into knobs and cut into creases by the billows. \`rise\` is the
/// height a march's step from the point climbs, over which the base's fade is
/// taken whole, so how much of the base a step holds never turns on where in
/// it the step began. \`footprint\` is the metres a texel of the frame spans
/// there; \`frayed\` adds the finest billows.
fn deckWater(
  about: vec3f,
  height: f32,
  rise: f32,
  weather: Weather,
  heaps: Heaps,
  footprint: f32,
  frayed: bool,
) -> f32 {
  let depth = weather.ceil - weather.base;
  let above = height - weather.base;
  let roof = max(depth, heaps.roof);
  if (above <= 0.0 || above >= roof) {
    return 0.0;
  }
  let level = above / depth;
  // How whole the sheet the weather lays between the heaps is.
  let sheet = smoothstep(0.1, 0.45, heaps.lift);
  // From far, the heaps' mean, flat below and as high as it is whole.
  let open = exp(-heaps.share);
  let mean = 1.0 - open * (1.0 - sheet);
  let crown = mix(0.65 * mean + 0.35, 1.0, 0.8 * weather.flat);
  // As much water as hides the share of the sky the heaps do, spread over
  // the mean's height: a ray straight down passes \`open\` of its light, as it
  // would between the heaps, and a slanting one less, as heaps hide one
  // another.
  // Faded in over its lowest and highest 30%, so seen edge-on it has no face.
  let thick = max(0.7 * depth * crown, 1.0);
  let heaped = min(heaps.share / (DECK_EXTINCTION * thick), 1.0);
  var water =
    mix(heaped, 1.0, sheet)
      * smoothstep(0.0, 0.3 * crown, level)
      * (1.0 - smoothstep(0.7 * crown, crown, level));
  if (heaps.told > 0.0) {
    let at = about + weather.warp;
    // Knobs some hundreds of metres across, from the detail's volume, so a
    // heap goes lumpy rather than leaning whole, filtered to three pixels so
    // none draws as grain.
    let blur = 3.0 * footprint;
    let lumps = noiseOn(CLOUDS_FINE, at, vec3f(1.0), blur, DETAIL_TEXELS, true);
    var knobs = 0.65 * lumps.g + 0.35 * lumps.a;
    if (frayed) {
      let fine =
        noiseOn(CLOUDS_FINE, at, vec3f(3.0), blur, DETAIL_TEXELS, true);
      // The finest billows only where three pixels still hold one, or they
      // break the outline into grain.
      knobs =
        mix(knobs, fine.g, 0.4 * (1.0 - smoothstep(8.0, 23.0, footprint)));
    }
    // The heap's surface over the point, metres over the base: its own dome
    // or the sheet between heaps, raised where the weather flattens the tops
    // in proportion to itself, so a dome keeps its shape as it grows, and
    // bowed under the layer's ceiling rather than cut flat by it.
    let low = max(heaps.rise, sheet * min(depth, 700.0));
    let ceiling = 0.95 * roof;
    // Held under ten, where tanh is one, as some drivers overflow past it.
    let surface =
      ceiling * tanh(min(low * (1.0 + 3.0 * weather.flat) / ceiling, 10.0));
    // Knobs push it out and creases cut it in, as deep as a small heap
    // keeps its shape: little at the base, which stays flat, and most at the
    // crown, which goes to cauliflower.
    let reach =
      weather.fine * min(HEAP_BILLOWS, 0.35 * max(surface, 0.0) + 40.0);
    let crowning = 0.3 + 0.7 * clamp(above / max(surface, 1.0), 0.0, 1.0);
    // The noise keeps near its middle, so its swing is widened toward the
    // reach — not so far that the clamp cuts its knobs into terraces.
    let swing = clamp(2.0 * (knobs - 0.5), -1.0, 1.0);
    let rough = swing * reach * crowning * smoothstep(0.0, 150.0, above);
    // The outline drawn over two pixels, as much given outside it as taken
    // inside, so a heap keeps its size from every distance; a heap under two
    // pixels goes soft rather than drawing as a speck some pixels hit.
    let inside = surface + rough - above;
    let ramp = max(100.0, 2.0 * footprint);
    // A rim thinner than a few hundred metres goes wispy rather than drawing
    // its flat base as a blade.
    let near =
      smoothstep(-0.5 * ramp, 0.5 * ramp, inside)
        * rampMean(above, above + rise, 120.0)
        * smoothstep(60.0, 250.0, surface);
    water = mix(water, near, heaps.told);
  }
  return weather.dense * water;
}
`,
  CLOUDS_BLOCK,
  CLOUDS_HEAPS,
  CLOUDS_NUMBERS,
);
