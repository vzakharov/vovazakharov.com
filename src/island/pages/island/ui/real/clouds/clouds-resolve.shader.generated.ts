// Generated from clouds-resolve.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { FRAME_BLOCK, RAY } from '@/island/shared/frame';

export const CLOUDS_RESOLVE = wgsl(
  'island/pages/island/ui/real/clouds/clouds-resolve',
  /* wgsl */ `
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

/// \`front\` with a clear sky's 0 taken past any cloud.
fn rangedFront(front: f32) -> f32 {
  return select(CLEAR_FRONT, front, front > 0.0);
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
  let lowPlace =
    (vec2f(pixel - phase) / f32(share) + 0.5) / vec2f(lowSize);
  var light = textureSampleLevel(freshLight, carryFilter, lowPlace, 0.0);
  var front = freshFrontHere;

  // Where the point this pixel shows stood on the last screen: a cloud at
  // its block's fresh front, a clear sky at infinity, where only turning
  // moves it.
  let sight = normalize(rayThrough(at.xy));
  var point = vec4f(sight, 0.0);
  if (freshFrontHere > 0.0) {
    point = vec4f(sight * freshFrontHere + carry.moved.xyz, 1.0);
  }
  let clip = carry.previous * point;
  if (clip.w > 1.0e-6) {
    let ndc = clip.xy / clip.w;
    let was = vec2f(ndc.x * 0.5 + 0.5, 0.5 - ndc.y * 0.5);
    if (all(was >= vec2f(0.0)) && all(was <= vec2f(1.0))) {
      let pastSize = vec2i(textureDimensions(pastFront));
      // Half pixels the point moved on screen: still, the last frame is
      // a true march of this very pixel, which no fresh pixel around it
      // may overrule, since a heap narrower than a block slips between them.
      let drift = length(was * vec2f(pastSize) - at.xy);
      let held = smoothstep(0.25, 1.0, drift);
      let pastTexel =
        clamp(vec2i(was * vec2f(pastSize)), vec2i(0), pastSize - 1);
      let pastFrontThen = textureLoad(pastFront, pastTexel, 0).r;
      // The last frame's front from this frame's eye.
      var carried = 0.0;
      if (pastFrontThen > 0.0) {
        carried =
          max(pastFrontThen - dot(sight, carry.moved.xyz), FRAME_NEAR);
      }
      let ranged = rangedFront(carried);
      let agrees =
        ranged >= nearest * (1.0 - FRONT_SLACK) - FRONT_MARGIN
          && ranged <= farthest * (1.0 + FRONT_SLACK) + FRONT_MARGIN;
      if (agrees || held == 0.0) {
        let past = textureSampleLevel(pastLight, carryFilter, was, 0.0);
        light = mix(past, clamp(past, least, most), held);
        front = carried;
      }
    }
  }
  return CarriedTexel(light, vec4f(front, 0.0, 0.0, 0.0));
}
`,
  FRAME_BLOCK,
  RAY,
);
