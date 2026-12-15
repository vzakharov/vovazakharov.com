// The clouds down each ray of a half-size frame: the deck marched between its
// floor and roof spheres, from the eye wherever it is — under the deck, in
// it or over it — and the ice cloud's sheet above. Each texel keeps the light
// the clouds send the eye through the air, what they let through, and how
// far off the nearest of them stands, for the frame to set them among the land.

import package::gpu::shared::shader::hash::{pointHash, unitOf};
import package::island::shared::frame::frame_block::{frame, PLANET_RADIUS};
import package::island::shared::frame::ray::{pixelSpan, rayThrough};
import package::nature::shared::air::air_light::air;
import package::nature::shared::sky::cloud_phase::cloudPhase;
import super::clouds_cirrus::cirrusOn;
import super::clouds_deck::{DECK_EXTINCTION, HEAP_BILLOWS, deckWater};
import super::clouds_field::{noiseOn, weatherAt};
import super::clouds_heaps::{HEAP_BEND, HEAP_LEAST_REACH, driftedWay, heapsAt, heapsTop};
import super::clouds_lit::{Clouded, cloudAir, deckLight, over};
import super::clouds_numbers::{CLOUDS_BODY, CLOUDS_JITTER_SALT, SHAPE_TEXELS};
import super::clouds_span::{crossingPast, deckSpan};
import super::clouds_noise3::noise3;

/// The most samples a ray takes of the deck.
const DECK_STEPS = 128;
/// The shortest step through a heap, metres, near the eye.
const DECK_FINE = 40.0;
/// How far toward the sun a cloud's point is read for the cloud between it
/// and the sun, metres: each step a heap's knob, a heap, and the field
/// beyond, so no one length of shadow repeats down a heap's side.
const DECK_LIGHT_STEPS = array<f32, 4>(40.0, 110.0, 300.0, 800.0);

/// The deck along `dir` over `span` metres, its steps shifted by `jitter`
/// in [0, 1).
fn marchDeck(dir: vec3f, span: vec2f, jitter: f32) -> Clouded {
  var out = Clouded(vec3f(0.0), 1.0, 0.0);
  if (span.y <= span.x) {
    return out;
  }
  let h = frame.zenith.w;
  let eye = frame.zenith.xyz * (PLANET_RADIUS + h);
  let texel = pixelSpan();
  let cosine = dot(dir, frame.zenith.xyz);
  let c = dot(dir, air.sun);
  let first = cloudPhase(c);
  let pace = max((span.y - span.x) / 56.0, 40.0);
  // Each pixel starts a fine step's share in, never a stride's, or a heap by
  // the deck's edge is missed by some pixels and not their neighbours; past
  // the start every pixel steps alike, so no grain is left at a pixel's size.
  // A fine step grows with the distance but never past the pace, or from far
  // off it outreaches the deck's depth and most pixels start past every cloud.
  let fine = min(DECK_FINE + 0.004 * span.x, pace);
  var t = span.x + fine * jitter;
  var weighted = 0.0;
  // On first meeting cloud the ray steps back half its last step and goes on
  // at half its steps a while, so where it meets a heap's face is found
  // finely, and alike for neighbouring pixels.
  var last = 0.0;
  var met = false;
  var finer = 0;
  for (var i = 0; i < DECK_STEPS; i++) {
    if (t >= span.y || out.through < 0.01) {
      break;
    }
    let stride = max(pace, (t - span.x) * 0.02);
    let about = dir * t;
    let centre = eye + about;
    let radius = length(centre);
    let footprint = t * texel;
    let weather = weatherAt(about, centre / radius, footprint);
    let height = radius - PLANET_RADIUS;
    // Outside the layer the weather gives this column, nothing to read: the
    // ray goes on to where it meets the layer's top or base, a fine step's
    // share in as at its start, rather than by a lattice of strides, which
    // would ring the point under an eye high over the deck; no more than two
    // strides at once, past which the column may have changed. It lands past
    // where a float's height can still read outside, a few metres of height
    // however low the ray climbs, or a ray just past the base would read as
    // under it again and be sent to the layer's far side, over the heaps.
    let top = heapsTop(weather.base, weather.ceil, weather.amount);
    if (height <= weather.base || height >= top) {
      let edge =
        crossingPast(cosine, select(weather.base, top, height >= top), t);
      let most = t + 2.0 * stride;
      let landing = normalize(eye + dir * min(edge, most));
      let climb = max(abs(dot(dir, landing)), 0.02);
      let past = 2.0 / climb + min(DECK_FINE + 0.004 * edge, pace) * jitter;
      t = select(most, edge + past, edge < most);
      last = 0.0;
      continue;
    }
    // Lumps a heap wide push each heap's outline aside, so none stays a ball.
    let lumps =
      noiseOn(CLOUDS_BODY, about, vec3f(5.0), footprint, SHAPE_TEXELS, false);
    let bend = (lumps.rgb - 0.5) * (2.0 * HEAP_BEND);
    let heaps =
      heapsAt(
        driftedWay(about),
        bend,
        weather.amount,
        weather.flat,
        weather.lump,
        footprint,
        height - weather.base,
      );
    // Over open sky the ray strides toward the nearest heap's billows, beside
    // it or over it; in a heap, finely enough to draw its outline. The bend
    // moves the heaps as the ray moves, by as much as it goes at the most, so
    // the ray goes half the clear stretch. Off every heap's dome it goes a
    // third of the least heap's reach at the least, which may enter a heap's
    // edge, where the step back finds it, but never passes over a heap.
    var step = stride;
    if (heaps.told > 0.0) {
      let clear = 0.5 * (heaps.clear - weather.fine * HEAP_BILLOWS);
      let offDome = select(0.0, HEAP_LEAST_REACH / 3.0, heaps.rise < 0.0);
      let least = max(DECK_FINE + 0.004 * t, offDome);
      step = clamp(clear, min(least, stride), stride);
    }
    if (finer > 0) {
      step *= 0.5;
      finer -= 1;
    }
    // The heights the step spans, over which the base fades in.
    let rise = step * dot(dir, centre / radius);
    let water = deckWater(about, height, rise, weather, heaps, footprint, true);
    // A trace of water, as at a base, is no heap's face to find finely.
    if (water > 0.02 && !met) {
      met = true;
      finer = 4;
      t -= 0.5 * last;
      continue;
    }
    if (water > 0.0) {
      let lift = dot(centre / radius, air.sun);
      // The cloud between the point and the sun, read at lengths that grow,
      // each shifted along its stretch by the pixel's own sequence, so the
      // knobs' shadows never draw as hatching down-sun. Past a knob's length
      // the heaps are read where the light is, so a beam leaves a heap
      // through its sunward side and not only over its dome.
      var depth = 0.0;
      var reach = 0.0;
      for (var j = 0; j < 4; j++) {
        let ahead = DECK_LIGHT_STEPS[j];
        let shift = fract(jitter * 7.0 + f32(i + j) * 0.618034);
        let toward = about + air.sun * mix(reach, ahead, shift);
        let up = length(eye + toward) - PLANET_RADIUS;
        var there = heaps;
        if (j >= 2) {
          there =
            heapsAt(
              driftedWay(toward),
              bend,
              weather.amount,
              weather.flat,
              weather.lump,
              footprint + reach,
              up - weather.base,
            );
        }
        depth +=
          deckWater(
            toward,
            up,
            0.0,
            weather,
            there,
            footprint + reach,
            false,
          ) * (ahead - reach);
        reach = ahead;
      }
      let sigma = water * DECK_EXTINCTION;
      let shell =
        clamp(
          (height - weather.base) / (weather.ceil - weather.base),
          0.0,
          1.0,
        );
      let lit =
        deckLight(height, lift, depth * DECK_EXTINCTION, first, shell) * sigma;
      let kept = exp(-sigma * step);
      // What the step scatters, integrated over its own thinning.
      out.light += out.through * (lit - lit * kept) / sigma;
      weighted += out.through * (1.0 - kept) * t;
      if (out.front <= 0.0) {
        out.front = t;
      }
      out.through *= kept;
    }
    last = step;
    t += step;
  }
  if (out.through < 0.01) {
    out.through = 0.0;
  }
  if (out.through < 1.0) {
    let reach = cloudAir(dir, weighted / (1.0 - out.through));
    out.light = out.light * reach.kept + reach.glow * (1.0 - out.through);
  }
  return out;
}

fn tuft(spot: vec3f, width: f32, span: f32, fade: f32, salt: u32) -> f32 {
  return noise3(spot / span, salt) * (1.0 - smoothstep(fade, span, width));
}

/// Once a pixel spans whole heaps, integrate the column's optical depth
/// once. Sampling both the view and light in fixed steps through a layer
/// thinner than the pixel leaves bands around the point under the eye.
fn distantDeck(dir: vec3f, span: vec2f, cosine: f32) -> Clouded {
  let empty = Clouded(vec3f(0.0), 1.0, 0.0);
  if (span.y <= span.x) {
    return empty;
  }
  let t = crossingPast(cosine, 2200.0, span.x);
  if (t >= span.y) {
    return empty;
  }
  let about = t * dir;
  let way =
    normalize(frame.zenith.xyz * (PLANET_RADIUS + frame.zenith.w) + about);
  let climb = max(-dot(way, dir), 0.08);
  let footprint = t * pixelSpan();
  let weather = weatherAt(about, way, footprint);
  let axis = driftedWay(about);
  // The cover map resolves fronts. Fray their edges at 32, 13 and 5 km,
  // each filtered out as the projected footprint overtakes it.
  let spot = axis * PLANET_RADIUS + weather.warp * 2.0;
  let width = footprint * inverseSqrt(climb);
  let tufts =
    tuft(spot, width, 32000.0, 12000.0, 80u)
      + 0.65 * tuft(spot, width, 13000.0, 5000.0, 81u)
      + 0.4 * tuft(spot, width, 5000.0, 1600.0, 82u);
  let lump = clamp(weather.lump + 0.47 * tufts, 0.0, 1.0);
  let heaps =
    heapsAt(
      axis,
      vec3f(0.0),
      weather.amount,
      weather.flat,
      lump,
      footprint,
      0.0,
    );
  let sheet = smoothstep(0.1, 0.45, heaps.lift);
  let vertical =
    weather.dense * (heaps.share * (1.0 + 2.5 * lump) - log(
      max(1.0 - sheet, 1e-5),
    ));
  if (vertical < 1e-5) {
    return empty;
  }
  let through = exp(-vertical / climb);
  let height = mix(weather.base, weather.ceil, 0.38 + lump * 0.48);
  let lift = dot(way, air.sun);
  let shade = min(0.55, 0.2 * vertical) / max(lift, 0.18);
  let lit = deckLight(height, lift, shade, cloudPhase(dot(dir, air.sun)), 0.78);
  let airToEye = cloudAir(dir, t);
  return
    Clouded(
      (lit * airToEye.kept + airToEye.glow) * (1.0 - through),
      through,
      t,
    );
}

fn deckAlong(dir: vec3f, cosine: f32, jitter: f32) -> Clouded {
  let span = deckSpan(cosine);
  let far =
    smoothstep(950.0, 1800.0, span.x * pixelSpan()) * smoothstep(
      80000.0,
      160000.0,
      frame.zenith.w,
    );
  if (far <= 0.0) {
    return marchDeck(dir, span, jitter);
  }
  let distant = distantDeck(dir, span, cosine);
  if (far >= 1.0) {
    return distant;
  }
  let near = marchDeck(dir, span, jitter);
  let front = select(distant.front, near.front, near.front > 0.0);
  return
    Clouded(
      mix(near.light, distant.light, far),
      mix(near.through, distant.through, far),
      front,
    );
}

struct CloudTexel {
  /// The light the clouds send the eye, and in a what they let through.
  @location(0) light: vec4f,
  /// In r: metres to the nearest cloud, 0 where there is none.
  @location(1) front: vec4f,
}

@fragment
fn cloudsMarchFragment(@builtin(position) at: vec4f) -> CloudTexel {
  let dir = normalize(rayThrough(at.xy));
  let cosine = dot(dir, frame.zenith.xyz);
  let jitter = unitOf(pointHash(vec3i(vec2i(at.xy), 0), CLOUDS_JITTER_SALT));
  let deck = deckAlong(dir, cosine, jitter);
  let cirrus = cirrusOn(dir, cosine);
  var seen = over(deck, cirrus);
  if (cirrus.front > 0.0 && (deck.front <= 0.0 || cirrus.front < deck.front)) {
    seen = over(cirrus, deck);
  }
  return
    CloudTexel(
      vec4f(seen.light, seen.through),
      vec4f(seen.front, 0.0, 0.0, 0.0),
    );
}
