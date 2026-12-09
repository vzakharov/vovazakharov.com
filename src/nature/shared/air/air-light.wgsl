// What a scene reads of the air: the sky down a ray, the air between the eye
// and a point, and the daylight on the ground. Distances and heights are
// metres; directions are unit and in the scene's own frame, whose up at the
// eye and whose sun the `air` uniform names. Light is in the scene's units,
// scaled by `air.light` — the sun's irradiance above the air — so a white
// matte face square to the sun there shows `air.light / π`.

import super::air_by_sun::airBySun;
import super::air_dome::{domeDown, domeSpot};
import super::air_shell::{AIR_STORED, Air, airSpan, amongTexels, shellCrossings};
import super::air_slot::AIR_GROUP;
import super::air_through::airThrough;

@group(AIR_GROUP) @binding(0) var<uniform> air: Air;
@group(AIR_GROUP) @binding(1) var airBilinear: sampler;
@group(AIR_GROUP) @binding(2) var airThroughTable: texture_2d<f32>;
@group(AIR_GROUP) @binding(3) var airDaylightTable: texture_2d<f32>;
@group(AIR_GROUP) @binding(4) var airSkyTable: texture_2d<f32>;
@group(AIR_GROUP) @binding(5) var airGlowTable: texture_3d<f32>;
@group(AIR_GROUP) @binding(6) var airVeilTable: texture_3d<f32>;

/// The turn of `dir` from the sun's bearing about up at the eye, zero to half
/// a circle, `cosine` being its cosine to up.
fn airTurn(dir: vec3f, cosine: f32) -> f32 {
  let level = dir - air.up * cosine;
  let size = dot(level, level);
  if (size < 1e-12) {
    return 0.0;
  }
  return acos(clamp(dot(level, air.sunward) / sqrt(size), -1.0, 1.0));
}

/// The clear sky's radiance down `dir` from the eye: the air's own light the
/// whole way to space or to the ground, with neither the sun's disc nor the
/// ground's light in it.
fn airSky(dir: vec3f) -> vec3f {
  let cosine = dot(dir, air.up);
  let spot =
    domeSpot(
      air.ground,
      air.height,
      cosine,
      airTurn(dir, cosine),
      vec2f(textureDimensions(airSkyTable)),
    );
  return
    air.light
      * textureSampleLevel(airSkyTable, airBilinear, spot, 0.0).rgb
      / AIR_STORED;
}

/// The metres from the eye to the ground down `dir`; negative where the ray
/// clears the planet.
fn airToGround(dir: vec3f) -> f32 {
  let cosine = dot(dir, air.up);
  if (!domeDown(air.ground, air.height, cosine)) {
    return -1.0;
  }
  return shellCrossings(air.ground, air.height, cosine, 0.0).x;
}

/// The air between the eye and a point.
struct AirReach {
  /// The radiance the air adds on the way.
  glow: vec3f,
  /// What the air keeps of the point's own radiance, per channel.
  kept: vec3f,
}

/// The air between the eye and the point `metres` along `dir`: a fragment
/// shows `colour * kept + glow`.
fn airReach(dir: vec3f, metres: f32) -> AirReach {
  let cosine = dot(dir, air.up);
  let span =
    airSpan(
      air.ground,
      air.height,
      cosine,
      domeDown(air.ground, air.height, cosine),
    );
  if (span.y <= span.x) {
    return AirReach(vec3f(0.0), vec3f(1.0));
  }
  let share = clamp((metres - span.x) / (span.y - span.x), 0.0, 1.0);
  let size = vec3f(textureDimensions(airGlowTable));
  let spot =
    vec3f(
      domeSpot(air.ground, air.height, cosine, airTurn(dir, cosine), size.xy),
      amongTexels(pow(share, 1.0 / air.bend), size.z),
    );
  return
    AirReach(
      air.light
        * share
        / AIR_STORED
        * textureSampleLevel(airGlowTable, airBilinear, spot, 0.0).rgb,
      exp(
        -share * textureSampleLevel(airVeilTable, airBilinear, spot, 0.0).rgb,
      ),
    );
}

/// What the whole air keeps, per channel, of a beam leaving `height` at
/// `cosine` to up there and running on to space — the sun's disc or a star
/// seen through it. Nothing where the planet is in the way.
fn airKept(height: f32, cosine: f32) -> vec3f {
  return airThrough(airThroughTable, airBilinear, air.ground, height, cosine);
}

/// The sun's irradiance on a face square to it at `height`, the sun at
/// `sunCosine` to up there: nothing in the planet's shadow.
fn airSunlight(height: f32, sunCosine: f32) -> vec3f {
  return air.light * airKept(height, sunCosine);
}

/// The sky's irradiance on a level face at `height`, the sun at `sunCosine`
/// to up there.
fn airSkylight(height: f32, sunCosine: f32) -> vec3f {
  return air.light * airBySun(airDaylightTable, airBilinear, height, sunCosine);
}
