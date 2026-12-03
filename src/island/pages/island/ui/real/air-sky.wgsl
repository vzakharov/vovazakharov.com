// The sky: the air's own light down each pixel's ray, and the sun's disc
// through it, behind everything.

import package::island::shared::frame::frame_block::{frame};
import package::island::shared::frame::ray::{rayThrough};
import package::nature::shared::air::air_light::{air, airKept, airSky};

/// The sun's angular radius, radians.
const SUN_RADIUS = 0.00465;

/// What the disc shows at its middle. The sun itself is some forty-six
/// thousand times a face it lights; a half float and the bloom both want
/// less.
const DISC_LIGHT = 600.0;

@fragment
fn airSkyFragment(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let way = normalize(rayThrough(at.xy));
  // A pixel's width, radians.
  let edge = 2.0 * length(frame.upward.xyz) * frame.viewport.w;
  let away = acos(clamp(dot(way, air.sun), -1.0, 1.0));
  let disc = 1.0 - smoothstep(SUN_RADIUS - edge, SUN_RADIUS + edge, away);
  let sun = DISC_LIGHT * disc * airKept(air.height, dot(way, air.up));
  return vec4f(airSky(way) + sun, 1.0);
}
