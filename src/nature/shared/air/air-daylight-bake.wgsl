// Draws the table of the sky's light on level ground: at each height and sun,
// the irradiance of the whole dome on a face turned straight up, per unit of
// the sun's irradiance above the air. Laid out as `air-by-sun.wgsl` says.

import super::air_by_sun::bySunPlace;
import super::air_march::{AirRay, airWalk};
import super::air_shell::{AIR_PI, AIR_STORED, Air, airSpan};

@group(0) @binding(0) var<uniform> air: Air;
@group(0) @binding(1) var bilinear: sampler;
@group(0) @binding(2) var through: texture_2d<f32>;
@group(0) @binding(3) var many: texture_2d<f32>;
@group(0) @binding(4) var daylightOut: texture_storage_2d<rgba16float, write>;

/// Rings of the dome tried, each holding an equal share of what a level face
/// takes, and the rays in each over the half circle to one side of the sun.
const DAYLIGHT_RINGS = 8;
const DAYLIGHT_SPOKES = 16;
const DAYLIGHT_STEPS = 24;

@compute @workgroup_size(8, 8)
fn bakeDaylight(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(daylightOut);
  let place = bySunPlace(vec2f(id.xy) / vec2f(size - 1u));
  let sunLevel = sqrt(max(1.0 - place.y * place.y, 0.0));
  var sum = vec3f(0.0);
  for (var i = 0; i < DAYLIGHT_RINGS; i++) {
    let cosine = sqrt((f32(i) + 0.5) / f32(DAYLIGHT_RINGS));
    let level = sqrt(max(1.0 - cosine * cosine, 0.0));
    let span = airSpan(air.ground, place.x, cosine, false);
    for (var j = 0; j < DAYLIGHT_SPOKES; j++) {
      let turn = AIR_PI * (f32(j) + 0.5) / f32(DAYLIGHT_SPOKES);
      let between = cosine * place.y + level * sunLevel * cos(turn);
      let ray = AirRay(air.ground, place.x, cosine, place.y, between);
      sum +=
        airWalk(through, many, bilinear, ray, span, DAYLIGHT_STEPS, 2.0).glow;
    }
  }
  let daylight = sum * AIR_PI / f32(DAYLIGHT_RINGS * DAYLIGHT_SPOKES);
  textureStore(daylightOut, id.xy, vec4f(AIR_STORED * daylight, 1.0));
}
