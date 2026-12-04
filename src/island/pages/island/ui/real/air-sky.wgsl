// The sky: the air's own light down each pixel's ray, the sun's disc through
// it, and by night the moonlit dome, the moon's disc and the stars, behind
// everything.

import package::gpu::shared::shader::hash::{cellHash, cellPoint, unitOf};
import package::island::shared::frame::air_lit::{LAMP_IN_AIR, nightSky};
import package::island::shared::frame::frame_block::{frame};
import package::island::shared::frame::ray::{pixelSpan, rayThrough};
import package::nature::shared::air::air_light::{air, airKept, airSky};

/// The sun's angular radius, radians; the moon's is all but the same.
const SUN_RADIUS = 0.00465;

/// What the disc shows at its middle. The sun itself is some forty-six
/// thousand times a face it lights; a half float and the bloom both want
/// less.
const DISC_LIGHT = 600.0;

/// What the moon's disc shows, times what the moon lays on a face square to
/// it: bright against the night, short of the sun's glare.
const MOON_DISC = 12.0;

/// The star lattice's cells along a cube face's edge, and the share of cells
/// that hold a star.
const STAR_CELLS = 600.0;
const STAR_SHARE = 0.04;
/// What the brightest star shows, as the moon's lamp in the air's units is.
const STAR_LIGHT = 2.5;

/// The disc of angular radius `radius` toward `toward` along `way`, its edge
/// `edge` radians soft: 1 inside, 0 outside.
fn discAlong(way: vec3f, toward: vec3f, radius: f32, edge: f32) -> f32 {
  let away = acos(clamp(dot(way, toward), -1.0, 1.0));
  return 1.0 - smoothstep(radius - edge, radius + edge, away);
}

/// The stars along `way`, a pixel `edge` radians across: one point at most in
/// each cell of a lattice on the cube's faces, each its own brightness, at
/// least a pixel wide so none flickers out as the eye turns.
fn starsAlong(way: vec3f, edge: f32) -> f32 {
  let size = abs(way);
  var face = 0u;
  var axis = way.x;
  var plane = way.yz / size.x;
  if (size.y >= size.x && size.y >= size.z) {
    face = 2u;
    axis = way.y;
    plane = way.xz / size.y;
  } else if (size.z >= size.x && size.z >= size.y) {
    face = 4u;
    axis = way.z;
    plane = way.xy / size.z;
  }
  face += select(0u, 1u, axis < 0.0);
  let at = (plane * 0.5 + 0.5) * STAR_CELLS;
  let cell = vec2i(floor(at));
  let word = cellHash(cell, 0x57a2u + face);
  let kept = unitOf(word);
  if (kept > STAR_SHARE) {
    return 0.0;
  }
  // A cell spans some two over `STAR_CELLS` radians; a star, one pixel.
  let across = max(0.5 * edge * STAR_CELLS, 0.05);
  let off = length(at - cellPoint(cell, word)) / across;
  let bright = pow(kept / STAR_SHARE, 3.0);
  return bright * (1.0 - smoothstep(0.5, 1.0, off)) * 0.05 / (across * across);
}

@fragment
fn airSkyFragment(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let way = normalize(rayThrough(at.xy));
  let edge = pixelSpan();
  let kept = airKept(air.height, dot(way, air.up));
  let sun = DISC_LIGHT * discAlong(way, air.sun, SUN_RADIUS, edge);
  let moonlight = frame.moonLamp.rgb * LAMP_IN_AIR;
  let moon =
    MOON_DISC * moonlight * discAlong(way, frame.moon.xyz, SUN_RADIUS, edge);
  let night = 1.0 - frame.sun.w;
  let tint = moonlight / max(length(moonlight), 1e-6);
  let stars = STAR_LIGHT * night * tint * starsAlong(way, edge);
  return vec4f(airSky(way) + nightSky(way) + (sun + moon + stars) * kept, 1.0);
}
