// Generated from sea-lobes.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader/wgsl';

import { WATER_LIGHT } from '../water/water-light.shader.generated';
import { WATER_OPTICS } from '../water/water-optics';

export const SEA_LOBES = wgsl(
  'nature/shared/seaface/sea-lobes',
  /* wgsl */ `
/// The least cosine between a facet's normal and the eye's line it is lit at.
const TURNED = 0.02;
/// The sun's disc, as the spread of slopes that mirror some part of it.
const DISC_SPREAD = 6e-6;
/// The facets that stand for a pixel's waves in what it mirrors.
const FACETS = 3;
/// Water deeper than this, metres, shows none of its bed.
const BED_SHOWS = 24.0;
/// The cosine of the sun's rays to the vertical once they are in the water.
const SUN_SINKS = 0.67;

/// What the waves under one pixel amount to.
struct Waves {
  /// The mean gradient of the surface's height, along x and z.
  slope: vec2f,
  /// The gradient's variance about that mean, along x and z, and their
  /// covariance: the waves the pixel is too coarse to show.
  spread: vec3f,
  /// How much the surface is squeezed sideways (negative at a sharp crest).
  squeeze: f32,
}

/// The sky map's level whose texels are as wide as the lobe a surface with
/// slope deviation \`deviation\` smears a reflection over — never under 1,
/// below which the sky draws its sun's disc, which is the glitter's to draw.
fn skyLod(deviation: f32) -> f32 {
  return clamp(log2(max(4.0 * deviation, 1e-4) * 512.0 / 3.14159), 1.0, 8.0);
}

/// One facet of a pixel's waves, as a mirror.
struct Facet {
  /// The way its reflection of the eye's line leaves, never downward.
  bounce: vec3f,
  /// The area of it the eye sees, and that area times the share it reflects.
  area: f32,
  mirrors: f32,
}

/// The facets standing for waves of slope \`waves.slope\` ± \`waves.spread\`
/// seen along \`toEye\`: the spread along the line of sight, since at a
/// glancing eye the ones leaning away hide behind the ones leaning in, which
/// is why a horizon neither mirrors the sky at its edge nor goes black.
fn facetsOf(waves: Waves, toEye: vec3f) -> array<Facet, FACETS> {
  let ahead = normalize(toEye.xz + vec2f(1e-6, 0.0));
  let along =
    sqrt(
      max(
        waves.spread.x * ahead.x * ahead.x
          + waves.spread.y * ahead.y * ahead.y
          + 2.0 * waves.spread.z * ahead.x * ahead.y,
        0.0,
      ),
    );
  var facets: array<Facet, FACETS>;
  for (var i = -1; i <= 1; i++) {
    // Gauss–Hermite: the mean and one point 1.732 deviations either side.
    let lean = waves.slope - 1.7320508 * f32(i) * along * ahead;
    let leant = normalize(vec3f(-lean.x, 1.0, -lean.y));
    // A facet the eye could only see from behind is one the mesh drew too
    // smooth to hide: it shows as the nearest facet that does face the eye.
    let normal =
      normalize(leant + toEye * max(TURNED - dot(leant, toEye), 0.0));
    let facing = dot(normal, toEye);
    let area = select(1.0, 4.0, i == 0) / 6.0 * facing / normal.y;
    var bounce = reflect(-toEye, normal);
    bounce.y = abs(bounce.y);
    facets[i + 1] = Facet(bounce, area, area * fresnel(facing));
  }
  return facets;
}

/// The sun's glitter toward \`toEye\` with the sun along \`toSun\`, per unit of
/// what a white matte face square to the sun shows: the share of facets under
/// the pixel that stand at just the slope that mirrors the sun to the eye, as
/// a Gaussian about the mean slope (Cox & Munk 1954), over the area \`shown\`
/// of sea the eye sees.
fn glint(waves: Waves, toEye: vec3f, toSun: vec3f, shown: f32) -> f32 {
  let half = normalize(toEye + toSun);
  if (half.y <= 0.0) {
    return 0.0;
  }
  let off = -half.xz / half.y - waves.slope;
  let sx = waves.spread.x + DISC_SPREAD;
  let sz = waves.spread.y + DISC_SPREAD;
  let cross = waves.spread.z;
  let det = max(sx * sz - cross * cross, 1e-12);
  let fit =
    (sz * off.x * off.x
      - 2.0 * cross * off.x * off.y
      + sx * off.y * off.y) / det;
  let density = exp(-0.5 * fit) / (6.2831853 * sqrt(det));
  let lifted = half.y * half.y;
  let light =
    fresnel(dot(toEye, half)) * density / (4.0 * shown * lifted * lifted);
  return min(3.14159 * light, 1200.0);
}

/// What deep water shows of \`falling\`, the light a white face would show
/// under the same sky: what its own scattering returns before absorption
/// takes the rest (Gordon et al. 1975).
fn upwelling(falling: vec3f) -> vec3f {
  return falling * 0.33 * BACKSCATTER / (ABSORB + BACKSCATTER);
}
`,
  WATER_LIGHT,
  WATER_OPTICS,
);
