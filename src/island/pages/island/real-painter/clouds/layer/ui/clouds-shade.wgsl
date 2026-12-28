// The deck baked into the frame's cloud shade map: for each texel of a
// square, the cloud standing over that column of the ground, summed straight
// up through the deck, and the height its water stands at on the mean.

import package::island::shared::frame::frame_block::{frame, PLANET_RADIUS};
import package::island::shared::frame::shade_map::{SHADE_TEXELS, SHADE_NEAR, SHADE_FAR};
import package::island::pages::island::real_painter::clouds::field::ui::clouds_deck::{DECK_EXTINCTION, deckWater};
import package::island::pages::island::real_painter::clouds::field::ui::clouds_field::{noiseOn, weatherAt};
import package::island::pages::island::real_painter::clouds::field::ui::clouds_heaps::{HEAP_BEND, driftedWay, heapsAt};
import package::island::pages::island::real_painter::clouds::field::ui::clouds_numbers::{CLOUDS_BODY, SHAPE_TEXELS};

/// The samples a column takes of the deck, bottom to top.
const SHADE_STEPS = 12;

/// The column under the texel at `at` of a square reaching `reach` from its
/// centre, the eye standing `offset` from that centre: in r its optical depth
/// straight up, in g the height its water stands at, metres over the sea.
fn shadeColumn(at: vec2f, reach: f32, offset: vec2f) -> vec4f {
  let along = (at / SHADE_TEXELS - 0.5) * (2.0 * reach) - offset;
  let h = frame.zenith.w;
  let eye = frame.zenith.xyz * (PLANET_RADIUS + h);
  let way =
    normalize(
      eye + frame.shadeEast.xyz * along.x + frame.shadeNorth.xyz * along.y,
    );
  // A texel holds only what is two of it wide, so the heaps are read as if
  // a texel were twice its width: a heap narrower than that stands in the
  // mean rather than as a speck the texel's centre happens on.
  let footprint = 4.0 * reach / SHADE_TEXELS;
  let low = way * PLANET_RADIUS - eye;
  let weather = weatherAt(low, way, footprint);
  let depth = weather.ceil - weather.base;
  if (weather.dense <= 0.0 || depth <= 0.0) {
    return vec4f(0.0, weather.base, 0.0, 0.0);
  }
  // The bend and the heaps read at the deck's middle, where the march reads
  // most of a heap.
  let middle = low + way * (weather.base + 0.5 * depth);
  let lumps =
    noiseOn(CLOUDS_BODY, middle, vec3f(5.0), footprint, SHAPE_TEXELS, false);
  let heaps =
    heapsAt(
      driftedWay(middle),
      (lumps.rgb - 0.5) * (2.0 * HEAP_BEND),
      weather.amount,
      weather.flat,
      weather.lump,
      footprint,
      0.5 * depth,
    );
  let rung = max(depth, heaps.roof) / f32(SHADE_STEPS);
  var sum = 0.0;
  var weighted = 0.0;
  for (var i = 0; i < SHADE_STEPS; i++) {
    let height = weather.base + (f32(i) + 0.5) * rung;
    let water =
      deckWater(
        low + way * height,
        height,
        0.0,
        weather,
        heaps,
        footprint,
        false,
      );
    sum += water;
    weighted += water * height;
  }
  let stands = select(weather.base, weighted / max(sum, 1e-6), sum > 0.0);
  return vec4f(sum * rung * DECK_EXTINCTION, stands, 0.0, 0.0);
}

@fragment
fn cloudsShadeNearFragment(@builtin(position) at: vec4f) -> @location(0) vec4f {
  return
    shadeColumn(
      at.xy,
      SHADE_NEAR,
      vec2f(frame.shadeEast.w, frame.shadeNorth.w),
    );
}

@fragment
fn cloudsShadeFarFragment(@builtin(position) at: vec4f) -> @location(0) vec4f {
  return shadeColumn(at.xy, SHADE_FAR, frame.shadeFar.xy);
}
