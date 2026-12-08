// The clouds' half frame rebuilt from a low pass that marched one pixel of
// each share×share block, at the block's `phase`, and from the half frame
// before. A pixel the low pass drew takes its fresh light and front; every
// other one takes the last frame's, found where the point it shows stood on
// the last screen, and, where the eye's move leaves that place in doubt, held
// to the range of the fresh pixels around it, so a heap's edge may soften for
// a frame but never trails. Where the last frame saw nothing there, or saw a
// cloud in doubt at a distance none of the fresh pixels around it shows, the
// fresh pixels stand in, filtered up.

import package::island::shared::frame::frame_block::FRAME_NEAR;
import package::island::shared::frame::ray::rayThrough;

struct CloudsCarry {
  /// The last half frame's view-projection, metres about its eye to clip.
  previous: mat4x4f,
  /// In xyz the eye less the last frame's eye, metres.
  moved: vec4f,
  /// The pixel of each block the low pass drew (xy), and the share (z).
  phase: vec4f,
}

@group(1) @binding(0) var<uniform> carry: CloudsCarry;
@group(1) @binding(1) var freshLight: texture_2d<f32>;
@group(1) @binding(2) var freshFront: texture_2d<f32>;
@group(1) @binding(3) var pastLight: texture_2d<f32>;
@group(1) @binding(4) var pastFront: texture_2d<f32>;
@group(1) @binding(5) var carryFilter: sampler;

/// Metres a clear sky's front counts as in the fresh range: past any cloud.
const CLEAR_FRONT = 1.0e12;
/// How far, as a share of the fresh fronts' range, a carried front may stray
/// out of it, and the metres it may always stray.
const FRONT_SLACK = 0.25;
const FRONT_MARGIN = 50.0;

struct CarriedTexel {
  @location(0) light: vec4f,
  @location(1) front: vec4f,
}

/// `front` with a clear sky's 0 taken past any cloud.
fn rangedFront(front: f32) -> f32 {
  return select(CLEAR_FRONT, front, front > 0.0);
}

/// `past` drawn toward the middle of the fresh range until it fits in it,
/// all four channels together: clamped one by one, a heap's light could keep
/// its cover and lose its glow, and turn dark.
fn fittedTo(past: vec4f, least: vec4f, most: vec4f) -> vec4f {
  let middle = 0.5 * (least + most);
  let reach = max(0.5 * (most - least), vec4f(1.0e-4));
  let out = abs(past - middle) / reach;
  return
    middle + (past - middle) / max(
      max(max(out.r, out.g), max(out.b, out.a)),
      1.0,
    );
}

/// The last frame's light at `place`, filtered Catmull-Rom from five bilinear
/// taps: a pixel carried over many frames is resampled every one of them, and
/// a bilinear filter would blur it a little more each time.
fn pastAt(place: vec2f) -> vec4f {
  let size = vec2f(textureDimensions(pastLight));
  let texel = place * size;
  let centre = floor(texel - 0.5) + 0.5;
  let f = texel - centre;
  let w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
  let w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  let w2 = f * (0.5 + f * (2.0 - 1.5 * f));
  let w3 = f * f * (-0.5 + 0.5 * f);
  // At least 1 for f in [0, 1).
  let w12 = w1 + w2;
  let before = (centre - 1.0) / size;
  let between = (centre + w2 / w12) / size;
  let after = (centre + 2.0) / size;
  let weights = vec4f(w12.x * w0.y, w0.x * w12.y, w12.x * w12.y, w3.x * w12.y);
  let lastWeight = w12.x * w3.y;
  let sum =
    textureSampleLevel(
      pastLight,
      carryFilter,
      vec2f(between.x, before.y),
      0.0,
    ) * weights.x
      + textureSampleLevel(
        pastLight,
        carryFilter,
        vec2f(before.x, between.y),
        0.0,
      ) * weights.y
      + textureSampleLevel(pastLight, carryFilter, between, 0.0) * weights.z
      + textureSampleLevel(
        pastLight,
        carryFilter,
        vec2f(after.x, between.y),
        0.0,
      ) * weights.w
      + textureSampleLevel(
        pastLight,
        carryFilter,
        vec2f(between.x, after.y),
        0.0,
      ) * lastWeight;
  // Only the four corners' small lobes are left out, so the weights sum to
  // 0.97 at least.
  let total = weights.x + weights.y + weights.z + weights.w + lastWeight;
  return max(sum / total, vec4f(0.0));
}

/// Where a point `front` metres along `sight` stood on the last screen, in
/// xy, and z 1 where it stood ahead of the last eye at all: a clear sky's 0
/// taken at infinity, where only turning moves it.
fn placeThen(sight: vec3f, front: f32) -> vec3f {
  var point = vec4f(sight, 0.0);
  if (front > 0.0) {
    point = vec4f(sight * front + carry.moved.xyz, 1.0);
  }
  let clip = carry.previous * point;
  if (clip.w <= 1.0e-6) {
    return vec3f(0.0);
  }
  let ndc = clip.xy / clip.w;
  return vec3f(ndc.x * 0.5 + 0.5, 0.5 - ndc.y * 0.5, 1.0);
}

@fragment
fn cloudsResolveFragment(@builtin(position) at: vec4f) -> CarriedTexel {
  let share = i32(carry.phase.z);
  let phase = vec2i(carry.phase.xy);
  let pixel = vec2i(at.xy);
  let lowSize = vec2i(textureDimensions(freshLight));
  let block = min(pixel / share, lowSize - 1);
  let freshFrontHere = textureLoad(freshFront, block, 0).r;
  if (all(pixel % share == phase)) {
    return
      CarriedTexel(
        textureLoad(freshLight, block, 0),
        vec4f(freshFrontHere, 0.0, 0.0, 0.0),
      );
  }

  var least = vec4f(1.0e9);
  var most = vec4f(-1.0e9);
  var nearest = CLEAR_FRONT;
  var farthest = 0.0;
  for (var j = -1; j <= 1; j++) {
    for (var i = -1; i <= 1; i++) {
      let around = clamp(block + vec2i(i, j), vec2i(0), lowSize - 1);
      let light = textureLoad(freshLight, around, 0);
      least = min(least, light);
      most = max(most, light);
      let front = rangedFront(textureLoad(freshFront, around, 0).r);
      nearest = min(nearest, front);
      farthest = max(farthest, front);
    }
  }

  // The fresh pixels filtered up: each low texel's centre is its block's
  // fresh pixel.
  let lowPlace = (vec2f(pixel - phase) / f32(share) + 0.5) / vec2f(lowSize);
  var light = textureSampleLevel(freshLight, carryFilter, lowPlace, 0.0);
  var front = freshFrontHere;

  // Where the point this pixel shows stood on the last screen, taken at its
  // block's fresh front.
  let sight = normalize(rayThrough(at.xy));
  let then = placeThen(sight, freshFrontHere);
  if (then.z > 0.0) {
    let was = then.xy;
    if (all(was >= vec2f(0.0)) && all(was <= vec2f(1.0))) {
      let pastSize = vec2i(textureDimensions(pastFront));
      let pastTexel =
        clamp(vec2i(was * vec2f(pastSize)), vec2i(0), pastSize - 1);
      let pastFrontThen = textureLoad(pastFront, pastTexel, 0).r;
      // The last frame's front from this frame's eye.
      var carried = 0.0;
      if (pastFrontThen > 0.0) {
        carried = max(pastFrontThen - dot(sight, carry.moved.xyz), FRAME_NEAR);
      }
      // Half pixels apart the point would have stood at the front the last
      // frame saw there instead: a turn moves every distance alike, so only
      // the eye's own move with a front in doubt sets them apart. Where they
      // agree the last frame is a true march of this point, which no fresh
      // pixel around it may overrule, since a heap narrower than a block
      // slips between them.
      let other = placeThen(sight, carried);
      let doubt = length((other.xy - was) * vec2f(pastSize));
      let held = select(1.0, smoothstep(0.25, 1.0, doubt), other.z > 0.0);
      let ranged = rangedFront(carried);
      let agrees =
        ranged >= nearest * (1.0 - FRONT_SLACK) - FRONT_MARGIN && ranged <= farthest * (1.0 + FRONT_SLACK) + FRONT_MARGIN;
      if (agrees || held == 0.0) {
        let past = pastAt(was);
        light = mix(past, fittedTo(past, least, most), held);
        front = carried;
      }
    }
  }
  return CarriedTexel(light, vec4f(front, 0.0, 0.0, 0.0));
}
