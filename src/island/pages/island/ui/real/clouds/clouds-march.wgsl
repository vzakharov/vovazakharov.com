// The clouds down each ray of a half-size frame: the deck marched between its
// floor and roof spheres, from the eye wherever it is — under the deck, in
// it or over it — and the ice cloud's sheet above. Each texel keeps the light
// the clouds send the eye through the air, what they let through, and how
// far off the nearest of them stands, for the frame to set them among the land.

import package::gpu::shared::shader::hash::{pointHash, unitOf};
import package::island::shared::frame::air_lit::{LAMP_IN_AIR, nightSkylight};
import package::island::shared::frame::frame_block::{frame, PLANET_RADIUS};
import package::island::shared::frame::lamps::PI;
import package::island::shared::frame::ray::{pixelSpan, rayThrough};
import package::nature::shared::air::air_light::{air, airReach, airSkylight, airSunlight};
import package::nature::shared::sky::cloud_phase::{cloudPhase, henyeyCloud};
import super::clouds_deck::{DECK_EXTINCTION, HEAP_BILLOWS, deckWater, noiseOn, weatherAt};
import super::clouds_heaps::{HEAP_BEND, driftedWay, heapsAt, heapsTop};
import super::clouds_numbers::{CLOUDS_BODY, CLOUDS_SWELL, CLOUDS_JITTER_SALT, CIRRUS_HEIGHT, DECK_FLOOR, DECK_ROOF, SHAPE_TEXELS};

/// What lights a cloud by night, spread through it as the sky's light is: the
/// night sky's fill and the moon, as high as it stands over the eye.
fn cloudNight() -> vec3f {
  let moon = max(dot(frame.moon.xyz, frame.zenith.xyz), 0.0);
  return nightSkylight() + frame.moonLamp.rgb * LAMP_IN_AIR * moon;
}

/// No cloud is marched farther off than this, metres: past it the air hides
/// them.
const DECK_REACH = 320000.0;
/// The most samples a ray takes of the deck.
const DECK_STEPS = 128;
/// The shortest step through a heap, metres, near the eye.
const DECK_FINE = 40.0;
/// How far toward the sun a cloud's point is read for the cloud between it
/// and the sun, metres: each step a heap's knob, a heap, and the field
/// beyond, so no one length of shadow repeats down a heap's side.
const DECK_LIGHT_STEPS = array<f32, 4>(40.0, 110.0, 300.0, 800.0);

/// Where a ray from the eye at `cosine` to up crosses the sphere `over`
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

/// Metres along a ray from the eye at `cosine` to up to where it next crosses
/// the sphere `over` metres above the sea past `t`: unbounded where it crosses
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

/// Where a ray at `cosine` to up is inside the deck: from x to y metres,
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

/// What the clouds along a ray amount to: the light they send the eye, what
/// they let through, and where the nearest of them is, metres.
struct Clouded {
  light: vec3f,
  through: f32,
  front: f32,
}

/// The light a cloud sends toward the eye per unit of its extinction, at a
/// point `height` over the sea, `lift` its sun's cosine to up there, with
/// `depth` the optical depth between it and the sun, `first` the phase of its
/// first scattering along the eye's ray, and `shell` its height within its
/// cloud's layer, 0 to 1.
fn deckLight(
  height: f32,
  lift: f32,
  depth: f32,
  first: f32,
  shell: f32,
) -> vec3f {
  let sun = airSunlight(height, lift);
  let sky = airSkylight(height, lift) + cloudNight();
  // The first scattering keeps the droplets' forward peak, the silver lining;
  // the light scattered again and again inside the cloud has forgotten its
  // way and comes out evenly, and there is more of it than of the first, so
  // a sunlit flank seen side-on stands near the white of a matte face rather
  // than at half of it, where the sky's fill would set its hue. Into the
  // cloud, the beam falls off at its full depth until what the droplets
  // scatter on forward, falling off at a quarter of it, outlasts it: a
  // shallow shadow keeps its whole contrast, a deep one bottoms out softly.
  let unshadowed = first + 1.8 + 1.4;
  let orders = unshadowed * max(exp(-depth), 0.7 * exp(-0.25 * depth));
  // Its crown sees the whole sky, its flanks less of it toward the base, its
  // underside the sunlit ground.
  let below = sun * max(lift, 0.0) * 0.06 * (1.0 - shell);
  return sun * orders / (4.0 * PI) + (sky * (0.35 + 0.65 * shell) + below) / PI;
}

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
    let heaps =
      heapsAt(
        driftedWay(about),
        (lumps.rgb - 0.5) * (2.0 * HEAP_BEND),
        weather.amount,
        weather.flat,
        weather.lump,
        footprint,
      );
    // Over open sky the ray strides toward the nearest heap's billows; in a
    // heap, finely enough to draw its outline. The bend moves the heaps as
    // the ray moves, by as much as it goes at the most, so the ray goes half
    // the clear stretch.
    var step = stride;
    if (heaps.told > 0.0) {
      let clear = 0.5 * (heaps.clear - weather.fine * HEAP_BILLOWS);
      step = clamp(clear, min(DECK_FINE + 0.004 * t, stride), stride);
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
      // knobs' shadows never draw as hatching down-sun.
      var depth = 0.0;
      var reach = 0.0;
      for (var j = 0; j < 4; j++) {
        let ahead = DECK_LIGHT_STEPS[j];
        let shift = fract(jitter * 7.0 + f32(i + j) * 0.618034);
        let toward = about + air.sun * mix(reach, ahead, shift);
        let up = length(eye + toward) - PLANET_RADIUS;
        depth +=
          deckWater(
            toward,
            up,
            0.0,
            weather,
            heaps,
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
    let reach = airReach(dir, weighted / (1.0 - out.through));
    out.light = out.light * reach.kept + reach.glow * (1.0 - out.through);
  }
  return out;
}

/// The ice cloud's sheet where `dir` crosses it: streaks drawn out along one
/// of the planet's axes, in the patches the weather leaves them.
fn cirrusOn(dir: vec3f, cosine: f32) -> Clouded {
  let none = Clouded(vec3f(0.0), 1.0, 0.0);
  let h = frame.zenith.w;
  let sheet = sphereCrossings(cosine, CIRRUS_HEIGHT);
  let ground = sphereCrossings(cosine, 0.0);
  let t = select(sheet.y, sheet.x, h > CIRRUS_HEIGHT);
  let blocked = ground.y > ground.x && ground.x > 0.0 && ground.x < t;
  if (sheet.y <= sheet.x || t <= 0.0 || t > DECK_REACH || blocked) {
    return none;
  }
  let about = dir * t;
  let centre = frame.zenith.xyz * (PLANET_RADIUS + h) + about;
  let footprint = t * pixelSpan();
  let weather = weatherAt(about, normalize(centre), footprint);
  if (weather.ice <= 0.0) {
    return none;
  }
  let streak =
    noiseOn(
      CLOUDS_SWELL,
      about,
      vec3f(1.0, 6.0, 6.0),
      footprint,
      SHAPE_TEXELS,
      false,
    );
  // A veil this thin is hardly seen from within a few kilometres of it.
  let veil = mix(0.1, 1.0, smoothstep(1000.0, 6000.0, abs(h - CIRRUS_HEIGHT)));
  let thin =
    0.45
      * veil
      * weather.ice
      * smoothstep(0.48, 0.72, 0.6 * streak.r + 0.4 * streak.b);
  if (thin <= 0.0) {
    return none;
  }
  let lift = dot(normalize(centre), air.sun);
  let sun = airSunlight(CIRRUS_HEIGHT, lift);
  let sky = airSkylight(CIRRUS_HEIGHT, lift) + cloudNight();
  let phase = 0.6 * henyeyCloud(dot(dir, air.sun), 0.75) + 0.4;
  let reach = airReach(dir, t);
  let light = thin * (sun * phase / (4.0 * PI) * 1.6 + sky / PI * 0.5);
  return Clouded(light * reach.kept + reach.glow * thin, 1.0 - thin, t);
}

/// `near` laid over `far`.
fn over(near: Clouded, far: Clouded) -> Clouded {
  var front = near.front;
  if (front <= 0.0) {
    front = far.front;
  }
  return
    Clouded(
      near.light + near.through * far.light,
      near.through * far.through,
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
  let deck = marchDeck(dir, deckSpan(cosine), jitter);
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
