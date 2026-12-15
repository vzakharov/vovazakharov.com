// Generated from clouds-deck.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { CLOUDS_FIELD } from './clouds-field.shader.generated';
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

/// Height of the connected part of the cloud. A low sheet fills much
/// of its layer. Deep convection leaves room above it for towers.
fn bankTop(depth: f32, lift: f32) -> f32 {
  return min(0.72 * depth, 2400.0) * lift;
}

const BASE_RAMP = 120.0;

fn rimDensity(surface: f32) -> f32 {
  return smoothstep(60.0, 250.0, surface);
}

/// A broad bank is more porous than the towers inside it. Water
/// accumulates toward the centre and in the level, closed decks.
fn bankDensity(lift: f32, flat: f32) -> f32 {
  return (0.025 + 0.065 * lift) * (1.0 + 1.6 * flat);
}

/// The integral of \`smoothstep(0, 1, x)\` from 0 to \`x\`.
fn smoothArea(x: f32) -> f32 {
  let c = clamp(x, 0.0, 1.0);
  return c * c * c * (1.0 - 0.5 * c) + max(x - 1.0, 0.0);
}

/// Optical depth before the weather's density multiplier. The base
/// ramp integrates to half its height. An open column transmits the
/// fraction of sky between heaps. The bank attenuates what gets through.
fn columnDepth(depth: f32, flat: f32, heaps: Heaps) -> f32 {
  let top = bankTop(depth, heaps.lift);
  let metres = BASE_RAMP * smoothArea(top / BASE_RAMP);
  return
    heaps.share + DECK_EXTINCTION
      * metres
      * rimDensity(top)
      * bankDensity(heaps.lift, flat);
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
  // From far, the heaps' mean, flat below and as high as it is whole.
  let optical = columnDepth(depth, weather.flat, heaps);
  let mean = 1.0 - exp(-optical);
  let crown = mix(0.65 * mean + 0.35, 1.0, 0.8 * weather.flat);
  // As much water as hides the share of the sky the heaps and the sheet do,
  // spread over the mean's height: a ray straight down passes \`1 - mean\` of
  // its light, as it would between them, and a slanting one less, as heaps
  // hide one another; a part sheet is a veil, and only a whole one the full
  // deck.
  // Faded in over its lowest and highest 30%, so seen edge-on it has no face.
  let thick = max(0.7 * depth * crown, 1.0);
  let whole = DECK_EXTINCTION * thick;
  let veil = min(optical / whole, 1.0);
  var water =
    veil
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
    let low = max(heaps.rise, 0.0);
    let ceiling = 0.95 * roof;
    // Held under ten, where tanh is one, as some drivers overflow past it.
    let dome =
      ceiling * tanh(min(low * (1.0 + 3.0 * weather.flat) / ceiling, 10.0));
    let bank = bankTop(depth, heaps.lift);
    let surface = max(dome, bank);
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
    let ramp = heapOutline(footprint);
    // A rim thinner than a few hundred metres goes wispy rather than drawing
    // its flat base as a blade.
    let core = smoothstep(0.0, 180.0, dome - bank);
    let near =
      smoothstep(-0.5 * ramp, 0.5 * ramp, inside)
        * rampMean(above, above + rise, BASE_RAMP)
        * rimDensity(surface)
        * mix(bankDensity(heaps.lift, weather.flat), 1.0, core);
    water = mix(water, near, heaps.told);
  }
  return weather.dense * water;
}
`,
  CLOUDS_FIELD,
  CLOUDS_HEAPS,
  CLOUDS_NUMBERS,
);
