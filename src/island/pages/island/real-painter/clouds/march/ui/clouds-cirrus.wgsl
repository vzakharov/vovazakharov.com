// The ice cloud: one thin sheet over the deck, drawn where a ray crosses it.

import package::island::pages::island::real_painter::deck::ui::deck_heights::CIRRUS_HEIGHT;
import package::island::shared::frame::frame_block::{frame, PLANET_RADIUS};
import package::island::shared::frame::lamps::PI;
import package::island::shared::frame::ray::pixelSpan;
import package::nature::shared::air::air_light::{air, airSkylight, airSunlight};
import package::nature::shared::sky::cloud_phase::henyeyCloud;
import package::island::pages::island::real_painter::clouds::field::ui::clouds_block::deckTurned;
import package::island::pages::island::real_painter::clouds::field::ui::clouds_field::{noiseAt, weatherAt};
import super::clouds_lit::{Clouded, cloudAir, cloudNight};
import package::island::pages::island::real_painter::clouds::field::ui::clouds_numbers::{CLOUDS_CROSS_TURN, CLOUDS_CROSSED, CLOUDS_SWELL, SHAPE_TEXELS};
import super::clouds_span::{DECK_REACH, sphereCrossings};

/// How many times over the swell is read along each axis: drawn out along x.
const CIRRUS_STRETCH = vec3f(1.0, 6.0, 6.0);

/// The ice cloud's sheet where `dir` crosses it: streaks drawn out along one
/// of the planet's axes, broken by a second swell crossing them, in the
/// patches the weather leaves them.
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
  // The level is picked for the squeezed axes, whose texels are the finest,
  // or the swell is read finer than a pixel and aliases into a lattice.
  let blur = footprint * CIRRUS_STRETCH.y;
  // Squeezed, a read's tile repeats every few kilometres across the streaks,
  // so its dashes stand in a grid; the weather's warp slides each read along
  // its own streaks, by several of its dashes and differently across them, so
  // no two rows of dashes line up and the streaks stay straight.
  let turned = deckTurned(about);
  let slide = vec3f(dot(weather.warp, vec3f(1.0, 1.0, 0.0)), 0.0, 0.0);
  let across = vec3f(dot(weather.warp, vec3f(0.0, -1.0, 1.0)), 0.0, 0.0);
  let streak =
    noiseAt(
      CLOUDS_SWELL,
      turned + slide,
      CIRRUS_STRETCH,
      blur,
      SHAPE_TEXELS,
      false,
    );
  // The same swell along `CLOUDS_CROSS_TURN`'s axes, so the sum lays no rows.
  let crossed =
    noiseAt(
      CLOUDS_CROSSED,
      CLOUDS_CROSS_TURN * turned + across,
      CIRRUS_STRETCH,
      blur,
      SHAPE_TEXELS,
      false,
    );
  // A veil this thin is hardly seen from within a few kilometres of it.
  let veil = mix(0.1, 1.0, smoothstep(1000.0, 6000.0, abs(h - CIRRUS_HEIGHT)));
  let thin =
    0.45
      * veil
      * weather.ice
      * smoothstep(0.48, 0.72, 0.5 * streak.r + 0.5 * crossed.b);
  if (thin <= 0.0) {
    return none;
  }
  let lift = dot(normalize(centre), air.sun);
  let sun = airSunlight(CIRRUS_HEIGHT, lift);
  let sky = airSkylight(CIRRUS_HEIGHT, lift) + cloudNight(lift);
  let phase = 0.6 * henyeyCloud(dot(dir, air.sun), 0.75) + 0.4;
  let reach = cloudAir(dir, t);
  let light = thin * (sun * phase / (4.0 * PI) * 1.6 + sky / PI * 0.5);
  return Clouded(light * reach.kept + reach.glow * thin, 1.0 - thin, t);
}
