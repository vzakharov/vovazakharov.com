// Generated from sea-foam.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { HASH } from '@/gpu/shared/shader/hash.shader.generated';
import { wgsl } from '@/gpu/shared/shader/wgsl';

import { SWELL_COURSE } from '../swell/swell-course';
import { SEA_FOAM_NUMBERS } from './sea-foam-numbers';
import { SEA_LACE } from './sea-lace.shader.generated';
import { SEA_SHORE } from './sea-shore.shader.generated';

export const SEA_FOAM = wgsl(
  'nature/shared/seaface/sea-foam',
  /* wgsl */ `
/// Seconds over which the foam a breaker leaves behind thins to 1/e.
const TRAIL_LASTS = 2.2;
/// The same for the bubbles it drives under, which outlast the foam on top.
const BUBBLES_LAST = 5.0;
/// And for the foam riding a swash sheet.
const SHEET_LASTS = 3.2;
/// How many times longer than wide the swash draws the lace's cells.
const DRAWN_OUT = 1.8;
/// The still waterline's distance from the island's middle, metres, about.
const SHORE_RADIUS = 30.0;
/// How many times finer the lace is on a swash sheet than out on the surf.
const FOAM_FINER = 2.4;
/// Bubbles to a metre of foam, where it thins enough to show them apart.
const BUBBLES = 38.0;
/// Still depth, metres, by which a breaker's foam rides at full strength.
const SURF_FLOATS = 0.3;
/// How wide a breaker's roller is from front to back, metres, about.
const ROLLER_WIDE = 1.2;
/// A sheet thinner than this, metres, is its own white edge.
const FOAM_EDGE = 0.025;

/// The lace at \`still\`, metres on the sea, in a pixel \`pixel\` metres
/// wide. Out on the surf its plan is the sea's own; on the beach the water
/// that carries it runs up and back, drawing the cells out up the sand, and a
/// sheet's thin foam breaks finer. The beach's plan is laid round the island
/// — metres along the shore by metres out from it — and joins itself on one
/// line in the island's lee.
fn lace(still: vec2f, dense: f32, shore: Shore, pixel: f32) -> f32 {
  if (dense <= 0.02) {
    return 0.0;
  }
  let ashore = smoothstep(-0.35, 0.0, shore.bed);
  var cover = 0.0;
  if (ashore < 1.0) {
    cover = laceAt(still, dense, pixel);
  }
  if (ashore > 0.0) {
    let out = max(length(still), 1.0);
    let round =
      atan2(
        still.x * SWELL_RUNS.y - still.y * SWELL_RUNS.x,
        -dot(still, SWELL_RUNS),
      );
    let beach =
      FOAM_FINER
        * SHORE_RADIUS
        * vec2f(log(out / SHORE_RADIUS) / DRAWN_OUT, round);
    cover =
      mix(
        cover,
        laceAt(beach, dense, FOAM_FINER * SHORE_RADIUS * pixel / out),
        ashore,
      );
  }
  // Where foam thins it comes apart into bubbles, the water between them
  // showing; a pixel wider than a bubble shows their mean.
  let apart =
    smoothstep(0.12, 0.45, cellWalls(still * BUBBLES, 23u)) * clamp(
      1.0 - BUBBLES * pixel,
      0.0,
      1.0,
    );
  return cover * (1.0 - apart * (1.0 - cover));
}

/// How much of a breaker's foam and bubbles the water at a point is deep
/// enough to carry: none where the still sea ends, all of it by
/// \`SURF_FLOATS\` metres deep, so the surf thins into the swash with no edge.
fn surfReaches(shore: Shore) -> f32 {
  return smoothstep(0.0, SURF_FLOATS, -shore.bed);
}

/// How thick the foam lies at \`still\`: the wind's whitecaps, where the
/// surface is squeezed to a point; a breaker's roller and what it leaves; and
/// the swash sheets' edges and backs. Over 1 where it is churning. A pixel
/// \`pixel\` metres wide shows a roller narrower than itself as its share
/// of the pixel.
fn foamThickness(still: vec2f, shore: Shore, squeeze: f32, pixel: f32) -> f32 {
  var dense = whitecaps(squeeze);
  let afloat = surfReaches(shore);
  if (afloat > 0.0 && shore.broken > 0.0) {
    // The roller's back edge is ragged: each stretch of crest lets go of
    // its foam a little sooner or later than the next.
    let ragged =
      shore.phase - 0.035 * mix(
        0.5,
        fbm(still * 1.7, 31u, 3),
        clamp(1.5 - 2.0 * pixel, 0.0, 1.0),
      );
    let roller =
      max(
        smoothstep(0.93, 0.965, shore.phase),
        1.0 - smoothstep(0.0, 0.035, ragged),
      );
    let trail = 0.75 * exp(-shore.phase * (SWELL_PERIOD / TRAIL_LASTS));
    let share = clamp(ROLLER_WIDE / pixel, 0.4, 1.0);
    dense =
      max(dense, afloat * shore.broken * max(1.4 * share * roller, trail));
  }
  for (var i = 0; i < 2; i++) {
    let sheet = shore.sheet[i];
    if (sheet > 0.0) {
      let since = shore.since[i];
      let edge =
        (1.0 - smoothstep(0.0, FOAM_EDGE, sheet)) * (0.35 + exp(
          -since / SHEET_LASTS,
        ));
      let back = 0.9 * exp(-since / SHEET_LASTS);
      dense = max(dense, max(edge, back) * smoothstep(0.0, 0.004, sheet));
    }
  }
  return dense;
}

/// The share of the water under a breaker's wake that is bubbles.
fn bubbles(shore: Shore) -> f32 {
  return
    surfReaches(shore)
      * shore.broken
      * exp(-shore.phase * (SWELL_PERIOD / BUBBLES_LAST));
}
`,
  SWELL_COURSE,
  HASH,
  SEA_FOAM_NUMBERS,
  SEA_LACE,
  SEA_SHORE,
);
