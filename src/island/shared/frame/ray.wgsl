// The eye's ray through a pixel, for a layer that finds its surface a pixel
// at a time.

import super::frame_block::{frame};

/// The way the pixel at `pixel` — a fragment's position — looks, one metre
/// ahead of the eye.
fn rayThrough(pixel: vec2f) -> vec3f {
  let across = pixel * frame.viewport.zw * 2.0 - 1.0;
  return
    frame.forward.xyz
      + across.x * frame.right.xyz
      - across.y * frame.upward.xyz;
}
