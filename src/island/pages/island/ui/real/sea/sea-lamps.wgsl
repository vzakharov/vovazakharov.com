// What lights the planet's sea, in the frame's radiance: the one module the
// sea asks for its sun, its moon and its sky, so whatever answers — the
// frame's lamps and the sky's one colour here — is changed in one place.

import package::island::shared::frame::frame_block::{frame};
import super::sea_block::{sea};

const PI = 3.141592653589793;

/// What a white matte face square to the sun shows.
fn seaSunLight() -> vec3f {
  return frame.sunLamp.rgb * sea.sky.w / PI;
}

/// What a white matte face square to the moon shows.
fn seaMoonLight() -> vec3f {
  return frame.moonLamp.rgb * sea.sky.w / PI;
}

/// What a white matte face under the open sky shows of the sky alone.
fn seaSkyFill() -> vec3f {
  return frame.skyLamp.rgb / PI;
}

/// The sky's radiance along `way`, blurred over a lobe `deviation` of slope
/// wide.
fn seaSky(way: vec3f, deviation: f32) -> vec3f {
  return sea.sky.rgb;
}
