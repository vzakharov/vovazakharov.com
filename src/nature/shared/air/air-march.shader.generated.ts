// Generated from air-march.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader/wgsl';

import { AIR_BY_SUN } from './air-by-sun.shader.generated';
import { AIR_SHELL } from './air-shell.shader.generated';
import { AIR_THROUGH } from './air-through.shader.generated';

export const AIR_MARCH = wgsl(
  'nature/shared/air/air-march',
  /* wgsl */ `
/// A ray by where it starts and how it lies to the sun.
struct AirRay {
  /// The planet's radius, metres.
  ground: f32,
  /// The start's height above the ground, metres.
  height: f32,
  /// The ray's cosine to up at its start.
  cosine: f32,
  /// The sun's cosine to up at its start.
  sunCosine: f32,
  /// The cosine between the ray and the sun.
  between: f32,
}

/// A point on a ray: its height, and the sun's cosine to up there.
struct AirSpot {
  height: f32,
  sunCosine: f32,
}

fn alongRay(ray: AirRay, far: f32) -> AirSpot {
  let height = heightAlong(ray.ground, ray.height, ray.cosine, far);
  let sunCosine =
    ((ray.ground + ray.height) * ray.sunCosine + far * ray.between) / (ray.ground + height);
  return AirSpot(height, clamp(sunCosine, -1.0, 1.0));
}

/// The metres of a slice \`length\` long that count, per channel, once the
/// slice's own dimming at \`fade\` a metre is taken off what it sends back.
fn sliceYield(fade: vec3f, length: f32) -> vec3f {
  let depth = fade * length;
  return
    select(
      (1.0 - exp(-depth)) / max(fade, vec3f(1e-30)),
      length * (1.0 - 0.5 * depth),
      depth < vec3f(1e-3),
    );
}

/// What a stretch of air adds and takes.
struct AirLit {
  /// The light it sends to the stretch's near end.
  glow: vec3f,
  /// Its optical depth: light crossing it keeps \`exp(-veil)\`.
  veil: vec3f,
}

/// The slice of \`ray\` between \`begin\` and \`to\` metres, judged at its middle:
/// the sun's light scattered once, and \`many\`'s light scattered more than once.
fn airSlice(
  through: texture_2d<f32>,
  many: texture_2d<f32>,
  bilinear: sampler,
  ray: AirRay,
  begin: f32,
  to: f32,
) -> AirLit {
  let spot = alongRay(ray, 0.5 * (begin + to));
  let mix = airMix(spot.height);
  let once =
    airThrough(
      through,
      bilinear,
      ray.ground,
      spot.height,
      spot.sunCosine,
    ) * (mix.gas * gasPhase(ray.between) + mix.haze * hazePhase(ray.between));
  let again =
    (mix.gas + mix.haze) * airBySun(
      many,
      bilinear,
      spot.height,
      spot.sunCosine,
    );
  return
    AirLit(
      (once + again) * sliceYield(mix.fade, to - begin),
      mix.fade * (to - begin),
    );
}

/// \`lit\` with the slice \`next\` beyond it.
fn litWith(lit: AirLit, next: AirLit) -> AirLit {
  return AirLit(lit.glow + exp(-lit.veil) * next.glow, lit.veil + next.veil);
}

/// The whole of \`ray\` between \`span\`'s ends in \`steps\` slices, their edges
/// spaced by the power \`bend\`.
fn airWalk(
  through: texture_2d<f32>,
  many: texture_2d<f32>,
  bilinear: sampler,
  ray: AirRay,
  span: vec2f,
  steps: i32,
  bend: f32,
) -> AirLit {
  var lit = AirLit(vec3f(0.0), vec3f(0.0));
  var begin = span.x;
  for (var i = 1; i <= steps; i++) {
    let to = mix(span.x, span.y, pow(f32(i) / f32(steps), bend));
    lit = litWith(lit, airSlice(through, many, bilinear, ray, begin, to));
    begin = to;
  }
  return lit;
}
`,
  AIR_BY_SUN,
  AIR_SHELL,
  AIR_THROUGH,
);
