// The clouds' shade on whatever the sun lights: a map of the cloud standing
// over each column of the ground about the eye, which the clouds' layer bakes
// and every lit surface reads, in two squares — a near one fine enough for a
// heap's own shadow and a far one for a field's mean. A texel holds how much
// cloud stands over it straight up, as optical depth, and the height it
// stands at; the slant to the sun is taken as it is read, so one map serves
// every hour.

import super::frame_block::{frame};
import super::shade_map::{SHADE_TEXELS, SHADE_NEAR, SHADE_FAR};

@group(0) @binding(1) var frameShade: texture_2d_array<f32>;
@group(0) @binding(2) var frameShadeFilter: sampler;

/// The lowest the sun is taken to stand, as its cosine to up: lower, the
/// shadow is cast farther than the near square reaches, and the far one's
/// mean stands for it.
const SHADE_LOWEST = 0.12;

/// The optical depth straight up over the column `along` metres east and
/// north of the eye on the map's square `layer`, reaching `reach` from its
/// centre, the eye standing `offset` from that centre: the column the sun
/// reaches a point `level` metres over the sea through, `toward` being how far
/// the sun's way runs across for each metre it climbs, read over a few texels
/// so a heap's ragged rim casts a soft edge. 0 outside the square.
fn shadeDepth(
  along: vec2f,
  level: f32,
  toward: vec2f,
  offset: vec2f,
  reach: f32,
  layer: i32,
) -> vec2f {
  let at = (along + offset) / (2.0 * reach) + 0.5;
  let over =
    textureSampleLevel(frameShade, frameShadeFilter, at, layer, 0.0);
  let lit = at + toward * max(over.g - level, 0.0) / (2.0 * reach);
  let edge = max(abs(lit.x - 0.5), abs(lit.y - 0.5)) * 2.0;
  let texel = 0.75 / SHADE_TEXELS;
  var depth = 0.0;
  for (var k = 0; k < 4; k++) {
    let corner = vec2f(f32(k & 1), f32(k >> 1u)) * 2.0 - 1.0;
    depth +=
      0.25
        * textureSampleLevel(
          frameShade,
          frameShadeFilter,
          lit + corner * texel,
          layer,
          0.0,
        ).r;
  }
  return vec2f(depth, 1.0 - smoothstep(0.8, 1.0, edge));
}

/// What of the sun's light a cloud `depth` deep along the sun's way lets
/// through: not only the beam that passes untouched, but what its droplets
/// scatter on forward, most of a beam at their phase — the two-stream
/// transmittance of a conservative cloud, `1 / (1 + 3/4 (1 - g) depth)` at
/// their asymmetry g of 0.85, so a heap's shadow keeps a fifth of the sun.
fn cloudPassing(depth: f32) -> f32 {
  return 1.0 / (1.0 + 0.11 * depth);
}

/// How much of the sun's light the clouds let through to a point `about` the
/// eye and `level` metres over the sea.
fn sunThrough(about: vec3f, level: f32) -> f32 {
  let up = dot(frame.sun.xyz, frame.zenith.xyz);
  if (up <= 0.0) {
    return 1.0;
  }
  let east = frame.shadeEast.xyz;
  let north = frame.shadeNorth.xyz;
  let along = vec2f(dot(about, east), dot(about, north));
  let slant = max(up, SHADE_LOWEST);
  let toward = vec2f(dot(frame.sun.xyz, east), dot(frame.sun.xyz, north)) / slant;
  let far =
    shadeDepth(along, level, toward, frame.shadeFar.xy, SHADE_FAR, 1);
  let near =
    shadeDepth(
      along,
      level,
      toward,
      vec2f(frame.shadeEast.w, frame.shadeNorth.w),
      SHADE_NEAR,
      0,
    );
  // Toward the near square's edge, and under a low sun, the far one's mean.
  let fine = near.y * smoothstep(SHADE_LOWEST * 0.6, SHADE_LOWEST, up);
  let depth = mix(far.x * far.y, near.x, fine);
  return cloudPassing(depth / slant);
}
