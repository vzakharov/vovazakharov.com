// The water over ground under the sea: the sea layer's slot in the land's
// shader, which hands the ground on as it came.

/// `colour`, the radiance leaving ground `depth` metres under the sea's level
/// at `about` the eye in metres, as it leaves the water over it.
fn underwater(colour: vec3f, depth: f32, about: vec3f) -> vec3f {
  return colour;
}
