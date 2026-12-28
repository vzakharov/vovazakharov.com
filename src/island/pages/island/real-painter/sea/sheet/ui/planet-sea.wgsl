// The planet's sea: one pixel of water on the sea's sphere, lit — the sky
// mirrored in its waves, the sun's and the moon's glitter, the water's own
// body and the wind's foam — and the sphere found per pixel, which is the
// sea wherever no mesh of it is laid.

import package::island::shared::frame::air_lit::{throughAir};
import package::island::shared::frame::frame_block::{frame};
import package::island::shared::frame::ray::{rayThrough};
import package::nature::shared::seaface::sea_lace::{FOAM, whitecaps, laceAt, frothed};
import package::nature::shared::seaface::sea_lobes::{BED_SHOWS};
import package::nature::shared::seaface::sea_numbers::UNSEEN_SPREAD;
import package::island::pages::island::real_painter::sea::waves::ui::planet_waves::{planeShares, wavesOn};
import package::island::pages::island::real_painter::sea::waves::ui::sea_block::{sea};
import package::island::pages::island::real_painter::water::ui::sea_water::{waterLight, WATER_BRIGHTEST};

/// The depth, metres, under which the wind's waves are stilled by the bed.
const SHOALS = 3.0;
/// What wet sand under water returns of the light that reaches it.
const SEA_BED = vec3f(0.42, 0.37, 0.27);

/// The foam `thick` deep at `place` on a sea facing `normal`, lit `white`,
/// in a pixel `pixel` metres wide: its colour, and in w how much of the pixel
/// it covers. The lace is laid as the waves are, once for each axis.
fn foamOn(
  place: vec3f,
  normal: vec3f,
  white: vec3f,
  thick: f32,
  pixel: f32,
) -> vec4f {
  var foam = vec4f(0.0);
  if (thick <= 0.02) {
    return foam;
  }
  let shares = planeShares(normal);
  for (var axis = 0u; axis < 3u; axis++) {
    let share = shares[axis];
    if (share <= 0.0) {
      continue;
    }
    let u = (axis + 1u) % 3u;
    let v = (axis + 2u) % 3u;
    let plan =
      vec2f(sea.anchor[0][u], sea.anchor[0][v]) + vec2f(place[u], place[v]);
    foam +=
      share * vec4f(frothed(white, plan, thick), laceAt(plan, thick, pixel));
  }
  return foam;
}

/// The light the sea at `place`, metres about the eye, sends the eye from a
/// surface whose mean faces `normal`, over the pixel's footprint `across`
/// and `down` the screen, the water there `column` metres deep.
fn seaLight(
  place: vec3f,
  normal: vec3f,
  across: vec3f,
  down: vec3f,
  column: f32,
) -> vec3f {
  // The lobes' frame: y along the normal, x and z level.
  let beside = normalize(sea.east.xyz - normal * dot(normal, sea.east.xyz));
  let before = cross(normal, beside);
  let lobes = mat3x3f(beside, normal, before);
  var waves = wavesOn(place, normal, beside, before, across, down);
  // Keep some chop in the last centimetres to break up reflections over sand.
  let stirred =
    0.32 * smoothstep(0.0, 0.16, column) + 0.68 * smoothstep(
      0.0,
      SHOALS,
      column,
    );
  waves.slope *= stirred;
  waves.spread *= stirred * stirred;
  waves.squeeze *= stirred;
  waves.spread += vec3f(UNSEEN_SPREAD, UNSEEN_SPREAD, 0.0);
  let lit = waterLight(place, normal, lobes, waves, column, SEA_BED);

  let rippled = lobes * normalize(vec3f(-waves.slope.x, 1.0, -waves.slope.y));
  let white =
    FOAM * (lit.sun * (0.3 + 0.7 * max(dot(rippled, frame.sun.xyz), 0.0))
      + lit.moon * (0.3 + 0.7 * max(dot(rippled, frame.moon.xyz), 0.0))
      + lit.fill);
  let pixel = sqrt(length(across) * length(down));
  // The surf: each swell's wash runs up the last of the water and thins out.
  let wash = 0.5 + 0.5 * sin(6.2832 * (frame.clock.x / 7.0 + column));
  let surge = clamp(0.54 + 2.6 * waves.slope.x + waves.squeeze, 0.0, 1.0);
  let surf =
    (1.0 - smoothstep(0.02, 0.12 + 0.38 * surge, column)) * mix(
      0.16,
      0.84,
      wash * surge,
    );
  let thick = max(whitecaps(waves.squeeze), surf);
  let foam = foamOn(place, normal, white, thick, pixel);
  let shown =
    clamp(mix(lit.water, foam.rgb, foam.w), vec3f(0.0), vec3f(WATER_BRIGHTEST));
  return throughAir(shown, place);
}

/// The sphere behind everything: drawn at the far plane after the sheets and
/// the land, it is the sea only where neither has drawn — past the tiles in
/// hand, and in the sliver between their flat horizon and the round one.
@fragment
fn seaSphereFragment(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let way = normalize(rayThrough(at.xy));
  // The near root of the ray against the sphere, in the form that keeps its
  // precision when the eye is two metres over a planet.
  let along = sea.eye.x * dot(way, frame.zenith.xyz);
  let inside = along * along - sea.eye.y;
  let reach = sea.eye.y / (sqrt(max(inside, 0.0)) - along);
  let place = way * reach;
  let across = dpdx(place);
  let down = dpdy(place);
  if (along >= 0.0 || inside < 0.0) {
    discard;
  }
  let normal = normalize(frame.zenith.xyz * sea.eye.x + place);
  return vec4f(seaLight(place, normal, across, down, BED_SHOWS), 1.0);
}
