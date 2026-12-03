// The sky's stand-in: one colour over the whole screen, behind everything.

import package::island::shared::frame::cover::{coverClip};

struct FlatSky {
  /// The sky's colour, linear radiance.
  colour: vec4f,
}

@group(1) @binding(0) var<uniform> flatSky: FlatSky;

@vertex
fn flatSkyVertex(
  @builtin(vertex_index) index: u32,
) -> @builtin(position) vec4f {
  return coverClip(index);
}

@fragment
fn flatSkyFragment() -> @location(0) vec4f {
  return vec4f(flatSky.colour.rgb, 1.0);
}
