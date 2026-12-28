// Generated from clouds-span.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { FRAME_BLOCK } from '@/island/shared/frame';

import { CLOUDS_NUMBERS } from './clouds-numbers';

export const CLOUDS_SPAN = wgsl(
  'island/pages/island/real-painter/clouds/ui/clouds-span',
  /* wgsl */ `
/// No cloud is marched farther off than this, metres: past it the air hides
/// them.
const DECK_REACH = 320000.0;

/// Where a ray from the eye at \`cosine\` to up crosses the sphere \`over\`
/// metres above the sea: x the near crossing, y the far, metres; y under x
/// where it misses.
fn sphereCrossings(cosine: f32, over: f32) -> vec2f {
  let h = frame.zenith.w;
  let b = (PLANET_RADIUS + h) * cosine;
  // The eye's radius squared less the sphere's, in factors a float32 keeps.
  let c = (h - over) * (2.0 * PLANET_RADIUS + h + over);
  let d = b * b - c;
  if (d < 0.0) {
    return vec2f(1.0, -1.0);
  }
  // The root that does not cancel, then the other from their product.
  let q = -b - select(-sqrt(d), sqrt(d), b >= 0.0);
  let other = c / q;
  return vec2f(min(q, other), max(q, other));
}

/// Metres along a ray from the eye at \`cosine\` to up to where it next crosses
/// the sphere \`over\` metres above the sea past \`t\`: unbounded where it crosses
/// no more.
fn crossingPast(cosine: f32, over: f32, t: f32) -> f32 {
  let crossings = sphereCrossings(cosine, over);
  if (crossings.y <= crossings.x) {
    return 1e30;
  }
  if (crossings.x > t) {
    return crossings.x;
  }
  return select(1e30, crossings.y, crossings.y > t);
}

/// Where a ray at \`cosine\` to up is inside the deck: from x to y metres,
/// none where y is not past x.
fn deckSpan(cosine: f32) -> vec2f {
  let h = frame.zenith.w;
  let roof = sphereCrossings(cosine, DECK_ROOF);
  let floor = sphereCrossings(cosine, DECK_FLOOR);
  let ground = sphereCrossings(cosine, 0.0);
  let floorAhead = floor.y > floor.x && floor.x > 0.0;
  var span = vec2f(0.0, roof.y);
  if (h > DECK_ROOF) {
    span = vec2f(roof.x, select(roof.y, floor.x, floorAhead));
  } else if (h >= DECK_FLOOR) {
    span.y = select(roof.y, min(roof.y, floor.x), floorAhead);
  } else {
    if (ground.y > ground.x && ground.x > 0.0) {
      return vec2f(0.0);
    }
    span.x = floor.y;
  }
  span.x = max(span.x, 0.0);
  span.y = min(span.y, span.x + DECK_REACH);
  return span;
}
`,
  FRAME_BLOCK,
  CLOUDS_NUMBERS,
);
