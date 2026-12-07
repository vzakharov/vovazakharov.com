// Generated from air-lit.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader/wgsl';

import { AIR_LIGHT } from '@/nature/shared/air/air-light.shader.generated';

import { FRAME_BLOCK } from './frame-block';
import { LAMPS } from './lamps.shader.generated';
import { SHADE } from './shade.shader.generated';

export const AIR_LIT = wgsl(
  'island/shared/frame/air-lit',
  /* wgsl */ `
/// The frame's lamps, which are per unit of the screen's white, in the air's
/// units.
const LAMP_IN_AIR = 9.0;

/// The night sky's fill — the moonlit air, the stars and the airglow — on a
/// face square to the zenith over the eye: the frame's sky lamp, which turns
/// moonlit blue by night, as the sun's going leaves it.
fn nightSkylight() -> vec3f {
  return frame.skyLamp.rgb * (1.0 - frame.sun.w) * LAMP_IN_AIR;
}

/// How much it is day where the sun stands at \`lift\` to up: the curve the
/// frame's daylight under the eye is.
fn daylightAt(lift: f32) -> f32 {
  return smoothstep(frame.twilight.x, frame.twilight.y, lift);
}

/// \`nightSkylight\` where the sun stands at \`lift\` to up, which over the eye
/// is the same light: from high up, the night side of the planet takes its
/// own night whatever the eye's.
fn nightSkylightAt(lift: f32) -> vec3f {
  let day = daylightAt(lift);
  let lamp =
    mix(frame.skyByNight.rgb, frame.skyByDay.rgb, day) * mix(
      frame.skyByNight.w,
      frame.skyByDay.w,
      day,
    );
  return lamp * (1.0 - day) * LAMP_IN_AIR;
}

/// The night sky's radiance along \`way\`: the dome whose fill
/// \`nightSkylight\` is, paler toward the horizon and about the moon.
fn nightSky(way: vec3f) -> vec3f {
  let up = max(dot(way, frame.zenith.xyz), 0.0);
  let horizon = 1.0 + 0.6 * (1.0 - smoothstep(0.0, 0.4, up));
  let risen = smoothstep(-0.05, 0.1, dot(frame.moon.xyz, frame.zenith.xyz));
  let moon = 1.0 + 2.0 * risen * pow(max(dot(way, frame.moon.xyz), 0.0), 8.0);
  return nightSkylight() / PI * horizon * moon;
}

/// The radiance a matte surface of \`albedo\` facing \`normal\` returns, \`about\`
/// the eye and \`level\` metres above the sea where up is \`zenith\`, in the
/// clouds' shade.
fn matteInAir(
  albedo: vec3f,
  normal: vec3f,
  zenith: vec3f,
  about: vec3f,
  level: f32,
) -> vec3f {
  let height = max(level, 0.0);
  let lift = dot(zenith, air.sun);
  let sun =
    airSunlight(height, lift)
      * max(dot(normal, air.sun), 0.0)
      * sunThrough(about, height);
  // A face leaning from level sees less of the sky and more of the ground.
  let fill =
    (airSkylight(height, lift) + nightSkylightAt(lift)) * mix(
      0.35,
      1.0,
      0.5 + 0.5 * dot(normal, zenith),
    );
  let moon =
    frame.moonLamp.rgb * max(dot(normal, frame.moon.xyz), 0.0) * LAMP_IN_AIR;
  return albedo / PI * (sun + fill + moon);
}

/// \`colour\`, the radiance leaving a point \`about\` the eye in metres, as the
/// eye has it through the air between them.
fn throughAir(colour: vec3f, about: vec3f) -> vec3f {
  let metres = length(about);
  let reach = airReach(about / max(metres, 1e-6), metres);
  return colour * reach.kept + reach.glow;
}
`,
  AIR_LIGHT,
  FRAME_BLOCK,
  LAMPS,
  SHADE,
);
