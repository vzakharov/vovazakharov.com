// Generated from clouds-deck.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { CLOUDS_BLOCK } from './clouds-block.shader.generated';
import { CLOUDS_NUMBERS } from './clouds-numbers';

export const CLOUDS_DECK = wgsl(
  'island/pages/island/ui/real/clouds/clouds-deck',
  /* wgsl */ `
/// What a metre of the densest cloud takes out of a beam.
const DECK_EXTINCTION = 0.045;

/// The weather over a point: each kind's cover, 0 to 1, and how high the
/// cumulus there towers.
struct Weather {
  cumulus: f32,
  stratus: f32,
  cirrus: f32,
  tops: f32,
  /// How far the deck's noise is pushed aside here, metres, so the tiles it
  /// repeats in never line up into a lattice seen from far.
  warp: vec3f,
}

/// The volume \`map\`, \`texels\` a side, at the point \`about\` the eye on the
/// anchor \`which\`, stretched \`stretch\` times along each axis, filtered over
/// \`footprint\` metres.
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

/// The weather over the point \`about\` the eye: wide patches of cloud and
/// clear, and within them belts where the deck is a flat stratus and others
/// where it heaps into cumulus.
fn weatherAt(about: vec3f) -> Weather {
  let wide =
    noiseOn(CLOUDS_WEATHER, about, vec3f(1.0), 1e5, SHAPE_TEXELS, false);
  let kind = noiseOn(CLOUDS_KIND, about, vec3f(1.0), 1e5, SHAPE_TEXELS, false);
  let cover = smoothstep(0.32, 0.6, 0.7 * wide.r + 0.3 * kind.g);
  let flat = smoothstep(0.55, 0.7, kind.b);
  // Bent at two scales: the wide one moves whole fields, the narrow one
  // breaks the rows within a field.
  let bend = noiseOn(CLOUDS_KIND, about, vec3f(7.3), 2e4, SHAPE_TEXELS, false);
  let kink = noiseOn(CLOUDS_KIND, about, vec3f(23.0), 5e3, SHAPE_TEXELS, false);
  return
    Weather(
      cover * (1.0 - 0.85 * flat),
      cover * flat,
      smoothstep(0.42, 0.68, wide.b),
      mix(CUMULUS_LOW, CUMULUS_HIGH, smoothstep(0.45, 0.9, wide.r)),
      (bend.rgb - 0.5) * 50000.0 + (kink.gbr - 0.5) * 16000.0,
    );
}

/// The water at the point \`about\` the eye and \`height\` over the sea, 0 to
/// 1, under \`weather\`; \`footprint\` is the metres a texel of the frame spans
/// there, which sets how fine a noise it can show; \`frayed\` adds the detail.
fn deckWater(
  about: vec3f,
  height: f32,
  weather: Weather,
  footprint: f32,
  frayed: bool,
) -> f32 {
  let up = (height - CUMULUS_BASE) / (weather.tops - CUMULUS_BASE);
  let flatUp = (height - STRATUS_BASE) / (STRATUS_TOP - STRATUS_BASE);
  let inCumulus = up > 0.0 && up < 1.0 && weather.cumulus > 0.01;
  let inStratus = flatUp > 0.0 && flatUp < 1.0 && weather.stratus > 0.01;
  if (!inCumulus && !inStratus) {
    return 0.0;
  }
  let body =
    noiseOn(
      CLOUDS_BODY,
      about + weather.warp,
      vec3f(1.0),
      footprint,
      SHAPE_TEXELS,
      false,
    );
  let swell =
    noiseOn(
      CLOUDS_SWELL,
      about + weather.warp,
      vec3f(1.0),
      footprint,
      SHAPE_TEXELS,
      false,
    );
  var water = 0.0;
  if (inCumulus) {
    let shape = 0.45 * body.r + 0.25 * swell.b + 0.3 * body.g;
    // The shape the noise must reach to hold cloud: lower under a fuller
    // cover, though even the fullest leaves gaps between the heaps, and
    // higher toward the crown, so a cloud is broad at its flat base. Seen
    // from far, the noise is filtered toward its mean, which would fall
    // under the threshold and leave nothing: the threshold falls with it, so
    // a field of heaps keeps its share of the sky from orbit.
    // Only on the eye's own ray: the sun's march, which takes no detail, stays
    // on the plain threshold, so a field seen from far is not shaded by the
    // thickening.
    let far = select(0.0, smoothstep(150.0, 2500.0, footprint), frayed);
    let least =
      mix(0.72, 0.42, weather.cumulus)
        + 0.14 * up
        + 0.3 * (1.0 - smoothstep(0.0, 0.06, up))
        - 0.2 * far * weather.cumulus;
    var heap = rise(shape, least);
    if (frayed && heap > 0.0) {
      let fine =
        noiseOn(
          CLOUDS_FINE,
          about + weather.warp,
          vec3f(1.0),
          footprint,
          DETAIL_TEXELS,
          true,
        );
      // Wisps under the base, knobs over the crown.
      let fray =
        mix(
          1.0 - fine.r,
          0.55 * fine.g + 0.45 * fine.a,
          smoothstep(0.1, 0.45, up),
        );
      heap = rise(heap, 0.55 * fray * (1.0 - 0.5 * heap));
    }
    // Filtered from far, the heaps thin as well as shrink: they are thickened
    // back, so a field of them stays white from orbit.
    water = min(heap * (1.0 + 1.5 * far), 1.0);
  }
  if (inStratus) {
    // Flat, and frayed only from beneath: a stratus deck is a sheet.
    let sheet = 0.65 * swell.r + 0.35 * body.b;
    let thick =
      smoothstep(0.0, 0.35, flatUp) * (1.0 - smoothstep(0.55, 1.0, flatUp));
    water =
      max(water, 0.55 * thick * rise(sheet, mix(0.62, 0.32, weather.stratus)));
  }
  return water;
}
`,
  CLOUDS_BLOCK,
  CLOUDS_NUMBERS,
);
