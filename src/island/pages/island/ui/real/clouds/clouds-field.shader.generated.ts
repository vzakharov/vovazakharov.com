// Generated from clouds-field.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { CLOUDS_BLOCK } from './clouds-block.shader.generated';
import { CLOUDS_NUMBERS } from './clouds-numbers';

export const CLOUDS_FIELD = wgsl(
  'island/pages/island/ui/real/clouds/clouds-field',
  /* wgsl */ `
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
  /// sixty kilometres across.
  lump: f32,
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
  let spot = select(about, deckTurned(about), clouds.anchor[which].w > 0.5);
  return noiseAt(which, spot, stretch, footprint, texels, detail);
}

/// \`noiseOn\` at \`spot\`, the point about the eye already in the frame the
/// anchor \`which\` lies in.
fn noiseAt(
  which: i32,
  spot: vec3f,
  stretch: vec3f,
  footprint: f32,
  texels: f32,
  detail: bool,
) -> vec4f {
  let period = CLOUDS_PERIODS[which];
  let at = (clouds.anchor[which].xyz + spot) / period * stretch;
  let level = max(log2(footprint * texels / period), 0.0);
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
  // The lumps are baked into the map, which never repeats: drawn from a tile,
  // they stood in a lattice over the globe. Their rims are frayed by the
  // bends' billows, which tile, but too slightly to show it, and ramp over a
  // good share of the noise, so a lump thins toward its rim rather than ending
  // at a cut. They go to their middle once a texel of the frame spans a texel
  // of the map, which holds no coarser level.
  let frayed = layers.w + 0.3 * (0.6 * bend.a + 0.4 * kink.a - 0.5);
  let lump =
    mix(smoothstep(0.2, 0.8, frayed), 0.5, smoothstep(5e3, 2e4, footprint));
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
`,
  CLOUDS_BLOCK,
  CLOUDS_NUMBERS,
);
