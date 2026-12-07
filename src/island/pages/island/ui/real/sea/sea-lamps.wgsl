// What lights the planet's sea, in the air tables' units: the one module the
// sea asks for its sun, its moon and its sky.

import package::island::shared::frame::air_lit::{LAMP_IN_AIR, nightSky, nightSkylightAt};
import package::island::shared::frame::frame_block::{frame};
import package::island::shared::frame::lamps::{PI};
import package::nature::shared::air::air_light::{air, airSky, airSkylight, airSunlight};

/// What a white matte face square to the sun shows at the sea's level, where
/// the sun stands at `lift` to up.
fn seaSunLight(lift: f32) -> vec3f {
  return airSunlight(0.0, lift) / PI;
}

/// What a white matte face square to the moon shows.
fn seaMoonLight() -> vec3f {
  return frame.moonLamp.rgb * LAMP_IN_AIR / PI;
}

/// What a white matte face under the open sky shows of the sky alone, at the
/// sea's level where the sun stands at `lift` to up.
fn seaSkyFill(lift: f32) -> vec3f {
  return (airSkylight(0.0, lift) + nightSkylightAt(lift)) / PI;
}

/// The sky's radiance along `way` as water mirrors it, `fill` being the
/// sky's fill there. The air's sky table is the sky about the eye, which is
/// the sky over the water while the eye is low; an eye well up the air sees
/// water far off under another sky, known there only by its fill.
fn seaSky(way: vec3f, fill: vec3f) -> vec3f {
  return
    mix(airSky(way) + nightSky(way), fill, smoothstep(2e3, 2e4, air.height));
}
