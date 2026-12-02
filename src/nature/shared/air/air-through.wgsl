// The table of what the whole air keeps of a beam: across, how far the beam
// travels to the air's top, least to most for its height; up, the height, as
// the distance to its horizon (Bruneton 2017). A beam the ground stops is not
// in the table, so the planet's shadow keeps a hard edge.

import super::air_medium::AIR_TOP;
import super::air_shell::{amongTexels, meetsGround, shellCrossings};

/// The height and cosine to up a unit place in the table stands for.
fn throughRay(ground: f32, unit: vec2f) -> vec2f {
  let reach = sqrt(AIR_TOP * (2.0 * ground + AIR_TOP));
  let level = reach * unit.y;
  let height = level * level / (sqrt(level * level + ground * ground) + ground);
  let least = AIR_TOP - height;
  let far = least + unit.x * (level + reach - least);
  if (far <= 0.0) {
    return vec2f(height, 1.0);
  }
  let cosine =
    (reach * reach - level * level - far * far) / (2.0
      * (ground + height)
      * far);
  return vec2f(height, clamp(cosine, -1.0, 1.0));
}

/// What the air keeps, per channel, of a beam leaving `height` at `cosine` to
/// up and running on to space: nothing where the ground is in its way.
fn airThrough(
  table: texture_2d<f32>,
  bilinear: sampler,
  ground: f32,
  height: f32,
  cosine: f32,
) -> vec3f {
  if (meetsGround(ground, height, cosine)) {
    return vec3f(0.0);
  }
  var begin = max(height, 0.0);
  var tilt = cosine;
  if (height > AIR_TOP) {
    let entry = shellCrossings(ground, height, cosine, AIR_TOP);
    if (entry.y <= 0.0 || entry.x >= entry.y) {
      return vec3f(1.0);
    }
    tilt = ((ground + height) * cosine + entry.x) / (ground + AIR_TOP);
    begin = AIR_TOP;
  }
  let reach = sqrt(AIR_TOP * (2.0 * ground + AIR_TOP));
  let level = sqrt(begin * (2.0 * ground + begin));
  let least = AIR_TOP - begin;
  let far = shellCrossings(ground, begin, tilt, AIR_TOP).y;
  let size = vec2f(textureDimensions(table));
  let spot =
    vec2f(
      amongTexels((far - least) / (level + reach - least), size.x),
      amongTexels(level / reach, size.y),
    );
  return textureSampleLevel(table, bilinear, spot, 0.0).rgb;
}
