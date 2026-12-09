// Draws the table of what the whole air keeps of a beam.

import super::air_medium::AIR_TOP;
import super::air_shell::{Air, airMix, heightAlong, shellCrossings};
import super::air_through::throughRay;

@group(0) @binding(0) var<uniform> air: Air;
@group(0) @binding(1) var throughOut: texture_storage_2d<rgba16float, write>;

const THROUGH_STEPS = 40;

@compute @workgroup_size(8, 8)
fn bakeThrough(@builtin(global_invocation_id) id: vec3u) {
  let size = textureDimensions(throughOut);
  let ray = throughRay(air.ground, vec2f(id.xy) / vec2f(size - 1u));
  let step =
    shellCrossings(air.ground, ray.x, ray.y, AIR_TOP).y / f32(THROUGH_STEPS);
  var depth = vec3f(0.0);
  for (var i = 0; i < THROUGH_STEPS; i++) {
    let far = (f32(i) + 0.5) * step;
    depth += airMix(heightAlong(air.ground, ray.x, ray.y, far)).fade * step;
  }
  textureStore(throughOut, id.xy, vec4f(exp(-depth), 1.0));
}
