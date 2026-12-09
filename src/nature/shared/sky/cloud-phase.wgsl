// How a cloud's droplets spread the light they scatter by the angle it turns:
// mostly forward, a little back.

/// Henyey and Greenstein's phase function for asymmetry `g` at cosine `c`,
/// against an even scatterer's.
fn henyeyCloud(c: f32, g: f32) -> f32 {
  return (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5);
}

/// How much brighter than an even scatterer a cloud's first scattering is
/// along a ray at cosine `c` to the sun: the silver lining and the
/// brightening of a cloud seen with the sun behind the eye.
fn cloudPhase(c: f32) -> f32 {
  return 0.65 * henyeyCloud(c, 0.6) + 0.35 * henyeyCloud(c, -0.3);
}
