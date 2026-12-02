// What stands between the sun and a point outdoors. The world's to say: this
// is a slot, and `worldSource` puts the consumer's own module in its place.

/// How much of the sun reaches `p` in the world frame: 1 in the sun, 0 in
/// the shadow of whatever the world stands in its way.
fn sunShadow(p: vec3f) -> f32 {
  return 1.0;
}
