// Three passes over one texture: `bright` halves the scene and keeps what is
// brighter than white, `down` halves again, and `up` doubles a level back
// onto the one above it, where the pipeline adds it. `bright` keeps one
// level's share, so the levels add up to their mean: the spread of the
// bright parts, as bright as they were.

import super::bloom_numbers::BLOOM_LEVELS;

@group(0) @binding(0) var source: texture_2d<f32>;
@group(0) @binding(1) var sourceSampler: sampler;

struct Varying {
  @builtin(position) clip: vec4f,
  @location(0) uv: vec2f,
}

@vertex
fn vertexMain(@builtin(vertex_index) index: u32) -> Varying {
  let corner = vec2f(f32((index << 1u) & 2u), f32(index & 2u));
  var out: Varying;
  out.clip = vec4f(corner * 2.0 - 1.0, 0.0, 1.0);
  out.uv = vec2f(corner.x, 1.0 - corner.y);
  return out;
}

/// `colour` with every component that is not a finite number taken as 0, as
/// its bits tell, which a compiler free to assume finite floats cannot fold
/// away: one such texel would otherwise spread over the whole frame.
fn finite(colour: vec3f) -> vec3f {
  let exponent = (bitcast<vec3u>(colour) >> vec3u(23u)) & vec3u(0xffu);
  return select(colour, vec3f(0.0), exponent == vec3u(0xffu));
}

fn at(uv: vec2f) -> vec3f {
  return finite(textureSampleLevel(source, sourceSampler, uv, 0.0).rgb);
}

/// The source around `uv`, `reach` texels wide: its middle and four corners.
fn spread(uv: vec2f, reach: f32) -> vec3f {
  let texel = reach / vec2f(textureDimensions(source));
  return
    (at(uv) * 4.0
      + at(uv + texel * vec2f(-1.0, -1.0))
      + at(uv + texel * vec2f(1.0, -1.0))
      + at(uv + texel * vec2f(-1.0, 1.0))
      + at(uv + texel * vec2f(1.0, 1.0))) / 8.0;
}

@fragment
fn bright(in: Varying) -> @location(0) vec4f {
  let colour = spread(in.uv, 1.0);
  let level = max(colour.r, max(colour.g, colour.b));
  let kept = max(level - 1.0, 0.0) / max(level, 1e-4);
  return vec4f(colour * (kept / BLOOM_LEVELS), 1.0);
}

@fragment
fn down(in: Varying) -> @location(0) vec4f {
  return vec4f(spread(in.uv, 1.0), 1.0);
}

@fragment
fn up(in: Varying) -> @location(0) vec4f {
  return vec4f(spread(in.uv, 0.75), 1.0);
}
