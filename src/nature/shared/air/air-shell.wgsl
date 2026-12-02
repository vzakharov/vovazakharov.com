// The air as a shell round a planet: where a ray enters and leaves it, and
// what it is made of at a height. Every place is a height above the ground
// in metres and every direction its cosine to straight up there, never a
// radius — a planet's radius leaves a 32-bit float half a metre of grain.

import super::air_medium::{AIR_TOP, GAS_HEIGHT, GAS_SCATTER, OZONE_ABSORB};
import super::air_medium::{HAZE_ABSORB, HAZE_HEIGHT, HAZE_LEAN, HAZE_SCATTER};
import super::air_medium::{OZONE_CENTRE, OZONE_HALF};

const AIR_PI = 3.14159265;
/// What every table of scattered light is multiplied by when stored: deep
/// twilight is a millionth of the sun, below where a 16-bit float keeps its
/// ten bits of grain, and the air's brightest glow is a few times the sun.
const AIR_STORED = 4096.0;

/// What the air's tables were last drawn for, and the light they are scaled to.
struct Air {
  /// Toward the sun, unit, in the scene's frame.
  sun: vec3f,
  /// The eye's height above the ground, metres.
  height: f32,
  /// Straight up at the eye, unit, in the scene's frame.
  up: vec3f,
  /// The planet's radius, metres.
  ground: f32,
  /// The level direction under the sun at the eye, unit.
  sunward: vec3f,
  /// The power a ray's distance axis is bent by: 2 packs samples toward an eye
  /// inside the air, 1 spreads them evenly for one above it.
  bend: f32,
  /// The sun's irradiance above the air on a face square to it, scene units.
  light: vec3f,
  /// The cosine between the sun and straight up at the eye.
  lift: f32,
}

/// The two distances at which a ray leaving `height` at `cosine` to up crosses
/// the shell `shell` above the ground, near then far; a ray that misses the
/// shell is taken to graze it.
fn shellCrossings(ground: f32, height: f32, cosine: f32, shell: f32) -> vec2f {
  let along = (ground + height) * cosine;
  let gap = (height - shell) * (2.0 * ground + height + shell);
  let root = sqrt(max(along * along - gap, 0.0));
  if (along < 0.0) {
    let far = root - along;
    return vec2f(gap / far, far);
  }
  let near = -along - root;
  return vec2f(near, select(gap / near, 0.0, near == 0.0));
}

/// The metres from `height` to its horizon.
fn toHorizon(ground: f32, height: f32) -> f32 {
  return sqrt(height * (2.0 * ground + height));
}

/// The angle from straight up to the horizon, seen from `height`.
fn horizonAngle(ground: f32, height: f32) -> f32 {
  return 0.5 * AIR_PI + atan2(toHorizon(ground, height), ground);
}

/// Whether a ray leaving `height` at `cosine` to up runs into the ground.
fn meetsGround(ground: f32, height: f32, cosine: f32) -> bool {
  let along = (ground + height) * cosine;
  return cosine < 0.0 && along * along >= height * (2.0 * ground + height);
}

/// The stretch of a ray that lies in the air, as distances from its start:
/// from where it enters, or the start, to where it leaves or — `down` — meets
/// the ground. Empty, both ends equal, for a ray that never enters.
fn airSpan(ground: f32, height: f32, cosine: f32, down: bool) -> vec2f {
  let top = shellCrossings(ground, height, cosine, AIR_TOP);
  if (top.y <= 0.0 || (height > AIR_TOP && top.x >= top.y)) {
    return vec2f(0.0);
  }
  let begin = max(top.x, 0.0);
  if (down) {
    return
      vec2f(begin, max(shellCrossings(ground, height, cosine, 0.0).x, begin));
  }
  return vec2f(begin, top.y);
}

/// The height of the point `far` metres along a ray leaving `height` at
/// `cosine` to up.
fn heightAlong(ground: f32, height: f32, cosine: f32, far: f32) -> f32 {
  let radius = ground + height;
  let rise = far * far + 2.0 * radius * far * cosine;
  return height + rise / (sqrt(max(radius * radius + rise, 0.0)) + radius);
}

/// What a metre of air does to light at a height, per channel.
struct AirMix {
  /// What the gas scatters.
  gas: vec3f,
  /// What the haze scatters.
  haze: vec3f,
  /// Everything a beam loses, scattered or absorbed.
  fade: vec3f,
}

fn airMix(height: f32) -> AirMix {
  let up = max(height, 0.0);
  let gas = exp(-up / GAS_HEIGHT);
  let haze = exp(-up / HAZE_HEIGHT);
  let ozone = max(0.0, 1.0 - abs(up - OZONE_CENTRE) / OZONE_HALF);
  return
    AirMix(
      GAS_SCATTER * gas,
      HAZE_SCATTER * haze,
      GAS_SCATTER * gas
        + (HAZE_SCATTER + HAZE_ABSORB) * haze
        + OZONE_ABSORB * ozone,
    );
}

/// The share of scattered light the gas sends `cosine` off its way, per steradian.
fn gasPhase(cosine: f32) -> f32 {
  return 3.0 / (16.0 * AIR_PI) * (1.0 + cosine * cosine);
}

/// The same for the haze (Cornette and Shanks).
fn hazePhase(cosine: f32) -> f32 {
  let lean = HAZE_LEAN * HAZE_LEAN;
  return
    3.0
      / (8.0 * AIR_PI)
      * (1.0 - lean)
      * (1.0 + cosine * cosine)
      / ((2.0 + lean) * pow(1.0 + lean - 2.0 * HAZE_LEAN * cosine, 1.5));
}

/// Where a unit coordinate falls among `size` texel centres, first to last.
fn amongTexels(unit: f32, size: f32) -> f32 {
  return (clamp(unit, 0.0, 1.0) * (size - 1.0) + 0.5) / size;
}
