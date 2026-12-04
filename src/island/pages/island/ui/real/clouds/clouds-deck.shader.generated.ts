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

/// The weather over a point, as \`clouds-weather.wgsl\` bakes it.
struct Weather {
  /// How many heaps stand, and how wide: none under -0.7, all over 0.3.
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
  /// How far the deck's noise is pushed aside here, metres, so the tiles it
  /// repeats in never line up into a lattice seen from far.
  warp: vec3f,
}

/// The volume \`map\`, \`texels\` a side, at the point \`about\` the eye on the
/// anchor \`which\`, stretched \`stretch\` times along each axis — whole times,
/// or the anchor's wrap would show — filtered over \`footprint\` metres.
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
  let level = max(log2(footprint * texels / period), 0.0);
  if (detail) {
    return textureSampleLevel(detailMap, cloudSampler, at, level);
  }
  return textureSampleLevel(shapeMap, cloudSampler, at, level);
}

/// \`value\` taken from \`[least, 1]\` to \`[0, 1]\`, nothing under \`least\`.
fn rise(value: f32, least: f32) -> f32 {
  return clamp((value - least) / max(1.0 - least, 1e-3), 0.0, 1.0);
}

/// The weather over the point \`about\` the eye, \`way\` its unit direction from
/// the planet's centre.
fn weatherAt(about: vec3f, way: vec3f) -> Weather {
  let amounts = textureSampleLevel(amountsMap, cloudSampler, way, 0.0);
  let layers = textureSampleLevel(layersMap, cloudSampler, way, 0.0);
  // Bent at two scales: the wide one moves whole fields, the narrow one
  // breaks the rows within a field.
  let bend = noiseOn(CLOUDS_KIND, about, vec3f(7.0), 2e4, SHAPE_TEXELS, false);
  let kink = noiseOn(CLOUDS_KIND, about, vec3f(23.0), 5e3, SHAPE_TEXELS, false);
  return
    Weather(
      amounts.x,
      amounts.y,
      amounts.z,
      amounts.w,
      layers.x,
      layers.y,
      layers.z,
      (bend.rgb - 0.5) * 50000.0 + (kink.gbr - 0.5) * 16000.0,
    );
}

/// How much of a cloud stands at the point \`about\` the eye and \`height\` over
/// the sea under \`weather\` and \`heaps\`, as a share of its full water: each
/// heap flat at its base and domed as high as it rises, its outline billowed
/// by the noise. \`footprint\` is the metres a texel of the
/// frame spans there; \`frayed\` adds the detail that wisps a heap's edge.
fn deckWater(
  about: vec3f,
  height: f32,
  weather: Weather,
  heaps: Heaps,
  footprint: f32,
  frayed: bool,
) -> f32 {
  let level = (height - weather.base) / (weather.ceil - weather.base);
  if (level <= 0.0 || level >= 1.0) {
    return 0.0;
  }
  let at = about + weather.warp;
  // From far, the heaps' mean, as high as it is whole.
  var cover = heaps.mean;
  var crown = 0.65 * heaps.mean + 0.35;
  if (heaps.told > 0.0) {
    let body = noiseOn(CLOUDS_BODY, at, vec3f(2.0), footprint, SHAPE_TEXELS, false);
    // The billows an eye under a heap tells, its towers and their knobs.
    let billows = weather.fine * (0.6 * body.b + 0.4 * body.r - 0.5);
    // A heap is domed as it rises, and whole a little way in from its rim.
    let dome = clamp(heaps.rise + heaps.lift - 0.05 + 0.4 * billows, 0.0, 1.0);
    cover = mix(cover, smoothstep(0.0, 0.15, dome), heaps.told);
    crown = mix(crown, dome, heaps.told);
  }
  if (cover <= 0.0) {
    return 0.0;
  }
  if (frayed) {
    let fine =
      noiseOn(CLOUDS_FINE, at, vec3f(1.0), footprint, DETAIL_TEXELS, true);
    // Wisps under the base, knobs over the crown, both only at the edge.
    let fray = mix(1.0 - fine.r, 0.55 * fine.g + 0.45 * fine.a, level);
    cover = rise(cover, 0.35 * fray * (1.0 - cover));
  }
  // Flat below; up to its crown, or one level.
  let top = mix(crown, 1.0, 0.8 * weather.flat);
  return
    weather.dense
      * cover
      * smoothstep(0.0, 0.12, level)
      * (1.0 - smoothstep(0.7 * top - 0.05, top, level));
}
`,
  CLOUDS_BLOCK,
  CLOUDS_HEAPS,
  CLOUDS_NUMBERS,
);
