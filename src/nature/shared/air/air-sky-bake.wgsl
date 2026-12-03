// Draws the sky as the eye sees it: for every ray `air-dome.wgsl` lays out,
// the light the air sends down it. The ground's own light is no part of it —
// a ray of the lower half carries only the air between the eye and the ground.

import super::air_dome::{domeRay, domeToSun};
import super::air_march::{AirRay, airWalk};
import super::air_shell::{AIR_STORED, Air, airSpan};

@group(0) @binding(0) var<uniform> air: Air;
@group(0) @binding(1) var bilinear: sampler;
@group(0) @binding(2) var through: texture_2d<f32>;
@group(0) @binding(3) var many: texture_2d<f32>;
@group(0) @binding(4) var skyOut: texture_storage_2d<rgba16float, write>;

const SKY_STEPS = 64;

@compute @workgroup_size(8, 8)
fn bakeSky(@builtin(global_invocation_id) id: vec3u) {
  let aim = domeRay(air.ground, air.height, id.xy, textureDimensions(skyOut));
  let cosine = cos(aim.angle);
  let ray =
    AirRay(
      air.ground,
      air.height,
      cosine,
      air.lift,
      domeToSun(aim.angle, aim.turn, air.lift),
    );
  let span = airSpan(air.ground, air.height, cosine, aim.down);
  let lit = airWalk(through, many, bilinear, ray, span, SKY_STEPS, air.bend);
  textureStore(skyOut, id.xy, vec4f(AIR_STORED * lit.glow, 1.0));
}
