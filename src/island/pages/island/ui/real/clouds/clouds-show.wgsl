// The half-size clouds laid over the full frame. The light is filtered up;
// the depth written is the nearest cloud's among the texels around, so the
// frame's own depth test, sample by sample, keeps every cloud behind the land
// out at the land's full resolution.

import package::island::shared::frame::frame_block::{frame, FRAME_NEAR};
import package::island::shared::frame::ray::rayThrough;

@group(1) @binding(0) var cloudLight: texture_2d<f32>;
@group(1) @binding(1) var cloudFront: texture_2d<f32>;
@group(1) @binding(2) var cloudFilter: sampler;

/// Clouds that let more than this through are not drawn.
const CLEAR_THROUGH = 0.9999;

struct ShownCloud {
  /// The clouds' light, and in a what they let through of what is behind.
  @location(0) light: vec4f,
  @builtin(frag_depth) depth: f32,
}

@fragment
fn cloudsShowFragment(@builtin(position) at: vec4f) -> ShownCloud {
  let size = vec2i(textureDimensions(cloudLight));
  let place = at.xy * frame.viewport.zw;
  // The tent smooths the march's jitter. A distant column has no
  // jitter and a second blur would erase its smallest cloud bands.
  let blur = 1.0 - smoothstep(20000.0, 160000.0, frame.zenith.w);
  var light = vec4f(0.0);
  if (blur <= 0.0) {
    light = textureSampleLevel(cloudLight, cloudFilter, place, 0.0);
  } else {
    let texel = blur / vec2f(size);
    for (var i = 0; i < 4; i++) {
      let offset = (vec2f(f32(i & 1), f32(i >> 1)) - 0.5) * texel;
      light +=
        0.25 * textureSampleLevel(cloudLight, cloudFilter, place + offset, 0.0);
    }
  }
  if (light.a > CLEAR_THROUGH) {
    discard;
  }
  let corner = vec2i(floor(place * vec2f(size) - 0.5));
  var front = 0.0;
  for (var i = 0; i < 4; i++) {
    let texel = clamp(corner + vec2i(i & 1, i >> 1), vec2i(0), size - 1);
    let near = textureLoad(cloudFront, texel, 0).r;
    if (near > 0.0 && (front <= 0.0 || near < front)) {
      front = near;
    }
  }
  if (front <= 0.0) {
    discard;
  }
  let ahead = front * dot(normalize(rayThrough(at.xy)), frame.forward.xyz);
  return ShownCloud(light, FRAME_NEAR / max(ahead, FRAME_NEAR));
}
