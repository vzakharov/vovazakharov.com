// The ground the sea lies on and breaks against. The world's to say: this is
// a slot, and `worldSource` puts the consumer's own module in its place.

/// The ground at `xz` in the world frame, metres over the still sea: negative
/// is a bed under water.
fn groundHeight(xz: vec2f) -> f32 {
  return -1000.0;
}

/// The ground's rise per metre at `xz`, along x and z, read wide enough to
/// say which way a shore faces.
fn groundRise(xz: vec2f) -> vec2f {
  return vec2f(0.0);
}
