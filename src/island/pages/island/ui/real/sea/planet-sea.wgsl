// The planet's sea: one pixel of water on the sea's sphere, lit — the sky
// mirrored in its waves, the sun's and the moon's glitter, the water's own
// body and the wind's foam — and the sphere found per pixel, which is the
// sea wherever no mesh of it is laid.

import package::island::shared::frame::cover::{coverClip};
import package::island::shared::frame::frame_block::{FRAME_NEAR, frame, PLANET_RADIUS};
import package::nature::shared::seaface::sea_lace::{FOAM, whitecaps, laceAt, frothed};
import package::nature::shared::seaface::sea_lobes::{BED_SHOWS, SUN_SINKS, FACETS, facetsOf, glint, upwelling};
import package::nature::shared::seaface::sea_numbers::UNSEEN_SPREAD;
import package::nature::shared::water::water_light::{fresnel, kept};
import super::planet_waves::{planeShares, wavesOn};
import super::sea_block::{sea};
import super::sea_lamps::{seaSunLight, seaMoonLight, seaSkyFill, seaSky};

/// The widest a land tile's cell draws, pixels. The land is flat triangles
/// under a round planet, each sagging below the sphere by its width squared
/// over eight radii — two kilometres for a whole face's cell — and the
/// sphere keeps its depth that far behind itself, so the land wins where it
/// sags: centimetres at a walker's horizon, under two pixels of ray from orbit.
const WIDEST_CELL = 48.0;
/// The samples of a pixel the scene's pass keeps.
const SAMPLES = 4.0;
/// Water's index of refraction.
const WATER_INDEX = 1.333;
/// The depth, metres, under which the wind's waves are stilled by the bed.
const SHOALS = 3.0;
/// What wet sand under water returns of the light that reaches it.
const SEA_BED = vec3f(0.42, 0.37, 0.27);

/// How much of a lamp along `toLamp` is up over a surface facing `normal`:
/// none once it has set there.
fn risen(normal: vec3f, toLamp: vec3f) -> f32 {
  return smoothstep(-0.01, 0.02, dot(normal, toLamp));
}

/// What a lamp showing `light` on a white face square to it sends into
/// water facing `normal`.
fn entering(light: vec3f, normal: vec3f, toLamp: vec3f) -> vec3f {
  let cosine = max(dot(normal, toLamp), 0.0);
  return light * cosine * (1.0 - fresnel(cosine));
}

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

/// What a bed under `column` metres of water sends back up to the surface
/// along a ray `through` metres long in the water, of the light `sun`, `moon`
/// and sky send into a sea facing `normal`, mixed into the open water's own
/// `under` by how much of the bed still shows.
fn overBed(
  under: vec3f,
  column: f32,
  through: f32,
  sun: vec3f,
  moon: vec3f,
  normal: vec3f,
) -> vec3f {
  let lit =
    SEA_BED * ((entering(sun, normal, frame.sun.xyz) + entering(
      moon,
      normal,
      frame.moon.xyz,
    )) * kept(column / SUN_SINKS) + seaSkyFill() * kept(column));
  let shows = smoothstep(BED_SHOWS, 0.5 * BED_SHOWS, column);
  return
    mix(
      under,
      lit * kept(through) + under * (vec3f(1.0) - kept(1.5 * through)),
      shows,
    );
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
  let toEye = -normalize(place);
  // The lobes' frame: y along the normal, x and z level.
  let beside = normalize(sea.east.xyz - normal * dot(normal, sea.east.xyz));
  let before = cross(normal, beside);
  let lobes = mat3x3f(beside, normal, before);
  var waves = wavesOn(place, normal, beside, before, across, down);
  // The wind's waves die as the water shoals under them.
  let stirred = smoothstep(0.0, SHOALS, column);
  waves.slope *= stirred;
  waves.spread *= stirred * stirred;
  waves.squeeze *= stirred;
  waves.spread += vec3f(UNSEEN_SPREAD, UNSEEN_SPREAD, 0.0);
  let eyeward = toEye * lobes;

  let deviation = sqrt(waves.spread.x + waves.spread.y);
  let facets = facetsOf(waves, eyeward);
  var sky = vec3f(0.0);
  var share = 0.0;
  var shown = 0.0;
  for (var i = 0; i < FACETS; i++) {
    let facet = facets[i];
    sky += facet.mirrors * seaSky(lobes * facet.bounce, deviation);
    share += facet.mirrors;
    shown += facet.area;
  }
  shown = max(shown, 1e-4);
  sky /= shown;
  share /= shown;

  let sunUp = risen(normal, frame.sun.xyz);
  let moonUp = risen(normal, frame.moon.xyz);
  let sun = seaSunLight() * sunUp;
  let moon = seaMoonLight() * moonUp;
  let falling =
    entering(sun, normal, frame.sun.xyz)
      + entering(moon, normal, frame.moon.xyz)
      + seaSkyFill();
  let glitter =
    sun * glint(waves, eyeward, frame.sun.xyz * lobes, shown) + moon * glint(
      waves,
      eyeward,
      frame.moon.xyz * lobes,
      shown,
    );
  var under = upwelling(falling);
  if (column < BED_SHOWS) {
    // The ray's cosine to the vertical once the surface has bent it.
    let glancing = 1.0 - eyeward.y * eyeward.y;
    let sinks = sqrt(1.0 - glancing / (WATER_INDEX * WATER_INDEX));
    under = overBed(under, column, column / sinks, sun, moon, normal);
  }
  let water = sky + (1.0 - share) * under + glitter;

  let rippled = lobes * normalize(vec3f(-waves.slope.x, 1.0, -waves.slope.y));
  let white =
    FOAM * (sun * (0.3 + 0.7 * max(dot(rippled, frame.sun.xyz), 0.0))
      + moon * (0.3 + 0.7 * max(dot(rippled, frame.moon.xyz), 0.0))
      + seaSkyFill());
  let pixel = sqrt(length(across) * length(down));
  // The surf: each swell's wash runs up the last of the water and thins out.
  let wash = 0.5 + 0.5 * sin(6.2832 * (frame.clock.x / 7.0 + column));
  let surf = smoothstep(0.7, 0.05, column) * mix(0.45, 1.0, wash);
  let thick = max(whitecaps(waves.squeeze), surf);
  let foam = foamOn(place, normal, white, thick, pixel);
  return mix(water, foam.rgb, foam.w);
}

struct SeaSphereVarying {
  @builtin(position) clip: vec4f,
  /// The way the pixel looks, one metre ahead of the eye.
  @location(0) ray: vec3f,
}

struct SeaSphereLit {
  @location(0) colour: vec4f,
  @builtin(frag_depth) depth: f32,
  @builtin(sample_mask) covered: u32,
}

@vertex
fn seaSphereVertex(@builtin(vertex_index) index: u32) -> SeaSphereVarying {
  var out: SeaSphereVarying;
  out.clip = coverClip(index);
  out.ray =
    frame.forward.xyz
      + out.clip.x * frame.right.xyz
      + out.clip.y * frame.upward.xyz;
  return out;
}

@fragment
fn seaSphereFragment(in: SeaSphereVarying) -> SeaSphereLit {
  let ahead = length(in.ray);
  let way = in.ray / ahead;
  // The near root of the ray against the sphere, in the form that keeps its
  // precision when the eye is two metres over a planet.
  let along = sea.eye.x * dot(way, frame.zenith.xyz);
  let inside = along * along - sea.eye.y;
  let reach = sea.eye.y / (sqrt(max(inside, 0.0)) - along);
  let place = way * reach;
  let across = dpdx(place);
  let down = dpdy(place);
  // The horizon crosses a pixel as a line: the pixel keeps the samples on
  // the sea's side of it.
  let over = clamp(0.5 + inside / max(fwidth(inside), 1e-20), 0.0, 1.0);
  let samples = u32(round(over * SAMPLES));
  if (along >= 0.0 || samples == 0u) {
    discard;
  }
  let normal = normalize(frame.zenith.xyz * sea.eye.x + place);
  var out: SeaSphereLit;
  out.colour = vec4f(seaLight(place, normal, across, down, BED_SHOWS), 1.0);
  out.covered = (1u << samples) - 1u;
  let cell =
    WIDEST_CELL * reach * 2.0 * length(frame.upward.xyz) * frame.viewport.w;
  let sag = cell * cell / (8.0 * PLANET_RADIUS);
  out.depth = FRAME_NEAR * ahead / (reach + sag);
  return out;
}
