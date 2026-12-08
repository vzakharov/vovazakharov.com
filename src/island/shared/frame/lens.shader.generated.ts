// Generated from lens.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader/wgsl';

export const LENS = wgsl(
  'island/shared/frame/lens',
  /* wgsl */ `
@group(0) @binding(0) var lensScene: texture_2d<f32>;
@group(0) @binding(1) var lensGlow: texture_2d<f32>;
@group(0) @binding(2) var lensBilinear: sampler;
/// x: how much it is day under the eye, 1 by day, 0 by night.
@group(0) @binding(3) var<uniform> lensDay: vec4f;

/// What the scene's radiance is scaled by before the film by day: a white
/// matte face square to the sun above the air prints just under white.
const EXPOSURE = 0.3;
/// How many times that the eye takes in by night, adapted to the dark, so the
/// moon and the night sky's fill print dim, cool and readable rather than
/// down in the film's toe.
const NIGHT_GAIN = 3.5;

/// The share of its colour dim light keeps to the eye by full night: the eye
/// loses colour before it loses form.
const NIGHT_CHROMA = 0.35;
/// The hue the night's colourless light takes, moonlit blue.
const NIGHT_TINT = vec3f(0.8, 0.95, 1.3);
/// The exposed light over which the eye sees colour whatever the hour: the
/// moon's disc and the stars.
const CONES = vec2f(0.2, 1.0);
/// Rec. 709 luminance weights.
const LUMA = vec3f(0.2126, 0.7152, 0.0722);

/// The share of the bloom's spread the lens lets in.
const GLOW = 0.03;

/// Exposed \`light\` as an eye under \`day\` of daylight sees it: by night, dim
/// light pales toward \`NIGHT_TINT\`.
fn nightSeen(light: vec3f, day: f32) -> vec3f {
  let y = dot(light, LUMA);
  let kept = mix(NIGHT_CHROMA, 1.0, max(day, smoothstep(CONES.x, CONES.y, y)));
  let pale = y * NIGHT_TINT / dot(NIGHT_TINT, LUMA);
  return mix(pale, light, kept);
}

/// The film's curve: scene light \`x\`, none of it negative, to the share of
/// white it prints.
fn lensFilm(x: vec3f) -> vec3f {
  return (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
}

@fragment
fn lensFragment(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let scene = textureLoad(lensScene, vec2i(at.xy), 0).rgb;
  let uv = at.xy / vec2f(textureDimensions(lensScene));
  let glow = textureSampleLevel(lensGlow, lensBilinear, uv, 0.0).rgb;
  let exposure = EXPOSURE * pow(NIGHT_GAIN, 1.0 - lensDay.x);
  var light = max(scene + glow * GLOW, vec3f(0.0)) * exposure;
  // By full day the light passes untouched, bit for bit.
  if (lensDay.x < 1.0) {
    light = nightSeen(light, lensDay.x);
  }
  let printed = clamp(lensFilm(light), vec3f(0.0), vec3f(1.0));
  return vec4f(pow(printed, vec3f(1.0 / 2.2)), 1.0);
}
`,
);
