// How light leaves the sea toward the eye under the outdoors' sky and sun:
// the sky mirrored in waves and the sun's glitter. Light is in the scene's
// units throughout, where `SUN_LIGHT` is what a white matte face square to
// the sun shows — π times less than the sun's irradiance.

import package::nature::shared::outdoors::outdoor_frame::frame;
import package::nature::shared::sky::sky::skyRadiance;
import package::nature::shared::air::sun::SUN_LIGHT;
import super::sea_lobes::{Waves, FACETS, skyLod, facetsOf, glint};

/// What a sea surface sends the eye by reflection.
struct Mirrored {
  /// The sky's light, already weighed by how much each facet reflects.
  sky: vec3f,
  /// The mean share reflected, so the rest is what enters the water.
  share: f32,
  /// The area the eye sees of a unit of sea, facets hidden by others left out.
  shown: f32,
}

/// The sky in waves of slope `waves.slope` ± `waves.spread`, seen along
/// `toEye`.
fn mirrored(waves: Waves, toEye: vec3f) -> Mirrored {
  let lod = skyLod(sqrt(waves.spread.x + waves.spread.y));
  let facets = facetsOf(waves, toEye);
  var out: Mirrored;
  var weight = 0.0;
  for (var i = 0; i < FACETS; i++) {
    let facet = facets[i];
    out.sky += facet.mirrors * skyRadiance(facet.bounce, lod);
    out.share += facet.mirrors;
    weight += facet.area;
  }
  out.shown = max(weight, 1e-4);
  out.sky /= out.shown;
  out.share /= out.shown;
  return out;
}

/// The sun's glitter off `waves` toward `toEye`, over the area `shown` of
/// sea the eye sees.
fn glitter(waves: Waves, toEye: vec3f, shown: f32) -> vec3f {
  return SUN_LIGHT * glint(waves, toEye, frame.sun.xyz, shown);
}
