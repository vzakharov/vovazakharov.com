// A matte surface in the planet's air: what the sun, the sky and the moon lay
// on it, and what the air between it and the eye does to that; and the night
// sky, which the air's tables, lit by the sun alone, leave black. Radiance is
// in the air tables' units, which the lens exposes.

import package::nature::shared::air::air_light::{air, airReach, airSkylight, airSunlight};
import super::frame_block::{frame};
import super::lamps::{PI};
import super::shade::{sunThrough};

/// The frame's lamps, which are per unit of the screen's white, in the air's
/// units.
const LAMP_IN_AIR = 9.0;

/// The night sky's fill — the moonlit air, the stars and the airglow — on a
/// face square to the zenith: the frame's sky lamp, which turns moonlit blue
/// by night, as the sun's going leaves it.
fn nightSkylight() -> vec3f {
  return frame.skyLamp.rgb * (1.0 - frame.sun.w) * LAMP_IN_AIR;
}

/// The night sky's radiance along `way`: the dome whose fill
/// `nightSkylight` is, paler toward the horizon and about the moon.
fn nightSky(way: vec3f) -> vec3f {
  let up = max(dot(way, frame.zenith.xyz), 0.0);
  let horizon = 1.0 + 0.6 * (1.0 - smoothstep(0.0, 0.4, up));
  let risen = smoothstep(-0.05, 0.1, dot(frame.moon.xyz, frame.zenith.xyz));
  let moon = 1.0 + 2.0 * risen * pow(max(dot(way, frame.moon.xyz), 0.0), 8.0);
  return nightSkylight() / PI * horizon * moon;
}

/// The radiance a matte surface of `albedo` facing `normal` returns, `about`
/// the eye and `level` metres above the sea where up is `zenith`, in the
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
    (airSkylight(height, lift) + nightSkylight()) * mix(
      0.35,
      1.0,
      0.5 + 0.5 * dot(normal, zenith),
    );
  let moon =
    frame.moonLamp.rgb * max(dot(normal, frame.moon.xyz), 0.0) * LAMP_IN_AIR;
  return albedo / PI * (sun + fill + moon);
}

/// `colour`, the radiance leaving a point `about` the eye in metres, as the
/// eye has it through the air between them.
fn throughAir(colour: vec3f, about: vec3f) -> vec3f {
  let metres = length(about);
  let reach = airReach(about / max(metres, 1e-6), metres);
  return colour * reach.kept + reach.glow;
}
