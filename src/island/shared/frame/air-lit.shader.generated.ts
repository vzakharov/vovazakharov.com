// Generated from air-lit.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader/wgsl';

import { AIR_LIGHT } from '@/nature/shared/air/air-light.shader.generated';
import { AIR_MEDIUM } from '@/nature/shared/air/air-medium';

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

/// How many times dimmer the night's lamps are to an eye adapted to full day
/// than to one adapted to full night. The moon lamp is a sixteenth of the
/// sun's where a real full moon is about a 400 000th, and the lens's night
/// gain is 3.5; the rest of the gap is the night-adapted eye the lamps are
/// tuned for.
const NIGHT_ADAPTS = 4000.0;

/// What share of the night's lamps the eye sees where the sun stands at
/// \`lift\` to up: all of them where it is at least as dark as over the eye,
/// and less by \`NIGHT_ADAPTS\` for each whole day the eye stands in more.
fn nightSeenAt(lift: f32) -> f32 {
  return pow(NIGHT_ADAPTS, -max(frame.sun.w - daylightAt(lift), 0.0));
}

/// What share of the sky lamp the night's fill lays on a face: the lens's
/// night gain lifts the film's toe to about twice what the fine look's lamps
/// lay, and the real ground's brighter albedo prints that half again over the
/// fine look's moonlit land, which a fuller share lit as by a pale day.
const NIGHT_FILL = 0.3;

/// The night's fill on a face where the sun stands at \`lift\` to up: from high
/// up, the night side of the planet takes its own night, as the eye adapted
/// to its own light sees it.
fn nightSkylightAt(lift: f32) -> vec3f {
  let day = daylightAt(lift);
  let lamp =
    mix(frame.skyByNight.rgb, frame.skyByDay.rgb, day) * mix(
      frame.skyByNight.w,
      frame.skyByDay.w,
      day,
    );
  return lamp * (1.0 - day) * nightSeenAt(lift) * LAMP_IN_AIR * NIGHT_FILL;
}

/// The moon's lamp on a face square to it where the sun stands at \`lift\` to
/// up, as the eye adapted to its own light sees it.
fn moonlightAt(lift: f32) -> vec3f {
  return frame.moonLamp.rgb * nightSeenAt(lift) * LAMP_IN_AIR;
}

/// The share of its colour a surface keeps to the eye by full night: the eye
/// loses colour before it loses form, so moonlit ground prints a blue-grey
/// rather than its day's green and sand.
const NIGHT_CHROMA = 0.35;
/// The hue a surface's colourless night light takes, moonlit blue.
const NIGHT_TINT = vec3f(0.8, 0.95, 1.3);
/// Rec. 709 luminance weights.
const LUMA = vec3f(0.2126, 0.7152, 0.0722);

/// \`colour\`, a surface's radiance, as the eye under the frame's daylight sees
/// it: paled toward \`NIGHT_TINT\` as the day goes, and by full day untouched.
/// What the sky holds — its own glow, the moon's disc, the stars — keeps its
/// colour, so this goes on surfaces only.
fn nightPaled(colour: vec3f) -> vec3f {
  let day = frame.sun.w;
  if (day >= 1.0) {
    return colour;
  }
  let y = dot(colour, LUMA);
  let pale = y * NIGHT_TINT / dot(NIGHT_TINT, LUMA);
  return mix(pale, colour, mix(NIGHT_CHROMA, 1.0, day));
}

/// What share of the radiance a dome lighting the ground with
/// \`nightSkylight\` would have the night sky shows: the fill is the
/// night-adapted eye's generous ambient, which a dome that bright would print
/// as a pale day.
const NIGHT_DOME = 0.17;

/// What of the moon's lamp the air about it scatters toward the eye: the
/// moon's halo, brightest and warm along the horizon, where its light and the
/// eye's line both cross the thick air low down.
const MOON_HALO = 0.06;

/// The night sky's radiance along \`way\`: a dim dome under the fill
/// \`nightSkylight\` is, paler toward the horizon, and the moon's halo. Both are
/// the air's own glow, so they thin with the gas left over the eye and are
/// gone above the air, where space is black.
fn nightSky(way: vec3f) -> vec3f {
  let up = max(dot(way, frame.zenith.xyz), 0.0);
  let horizon = 1.0 + 0.6 * (1.0 - smoothstep(0.0, 0.4, up));
  let dome = nightSkylight() / PI * NIGHT_DOME * horizon;
  let risen = smoothstep(-0.05, 0.1, dot(frame.moon.xyz, frame.zenith.xyz));
  let kept = airKept(max(frame.zenith.w, 0.0), up);
  let warm = kept / max(max(kept.r, max(kept.g, kept.b)), 1e-4);
  let halo =
    frame.moonLamp.rgb
      * LAMP_IN_AIR
      * MOON_HALO
      * risen
      * (1.0 - frame.sun.w)
      * pow(max(dot(way, frame.moon.xyz), 0.0), 8.0)
      * (0.5 + 1.5 * (1.0 - smoothstep(0.0, 0.3, up)))
      * warm;
  let over = exp(-max(frame.zenith.w, 0.0) / GAS_HEIGHT);
  return (dome + halo) * over;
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
  let moon = moonlightAt(lift) * max(dot(normal, frame.moon.xyz), 0.0);
  return nightPaled(albedo / PI * (sun + fill + moon));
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
  AIR_MEDIUM,
  FRAME_BLOCK,
  LAMPS,
  SHADE,
);
