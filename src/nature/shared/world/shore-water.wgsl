// The sea's slow surface where it meets the world's shore. The world's to
// say: this is a slot, and `worldSource` puts the consumer's own module in
// its place.

/// The sea's slow surface at `xz` in the world frame, `t` seconds into the
/// hour: metres over the still sea, with the swell, its surf and the swash
/// and no wind wave.
fn seaLevel(xz: vec2f, t: f32) -> f32 {
  return 0.0;
}

/// What a wave's swash keeps at `xz`, about 1: the shore's cusps.
fn shoreCusp(xz: vec2f) -> f32 {
  return 1.0;
}
