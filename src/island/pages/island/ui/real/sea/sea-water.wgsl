// Water lit from the stage, whatever stirs it: the sky mirrored in its
// facets, the sun's and the moon's glitter, and the water's own body over a
// bed that shows through the shallows. The sea and the rivers each bring
// their own waves and bed.

import package::island::shared::frame::air_lit::{nightPaled};
import package::island::shared::frame::frame_block::{frame, FRAME_NEAR};
import package::island::shared::frame::reflection::{REFLECT_BELOW, REFLECTION_GROUP};
import package::island::shared::frame::shade::{sunThrough};
import package::nature::shared::seaface::sea_lobes::{BED_SHOWS, SUN_SINKS, FACETS, facetsOf, glint, upwelling, Waves};
import package::nature::shared::water::water_light::{fresnel, kept};
import super::sea_lamps::{seaSunLight, seaMoonLight, seaSkyFill, seaSky};

/// The least sine of the eye's line above the mean surface the lobes are
/// asked about.
const LOWEST_EYE = 0.004;
/// The most a pixel of water shows, in the air's units: the sun's mirror in
/// calm water, which is as far as the glitter goes.
const WATER_BRIGHTEST = 1.2e4;
/// What share of the moon's lamp its glitter takes: the lamp lights the land
/// far over the moon's real share, and the water mirrors the moon's disc,
/// which is dim against that lamp, so a full share floodlights the sea. A
/// moon low ahead gathers the most glint off grazing water: the share is what
/// leaves it a sheen there rather than a white column.
const MOON_GLITTER = 0.01;
/// Water's index of refraction.
const WATER_INDEX = 1.333;

@group(REFLECTION_GROUP) @binding(0) var reflectedScene: texture_2d<f32>;
@group(REFLECTION_GROUP) @binding(1) var reflectionFilter: sampler;

const REFLECTION_STEPS = 12;

/// Project to the half-size scene. Reverse depth varies linearly along
/// the projected segment, including for a ray nearly parallel to a bank.
fn projected(clip: vec4f) -> vec3f {
  let ndc = clip.xyz / clip.w;
  return vec3f(vec2f(0.5) + ndc.xy * vec2f(0.5, -0.5), ndc.z);
}

fn reflectedDepth(uv: vec2f, size: vec2f) -> f32 {
  return textureLoad(reflectedScene, vec2i(uv * size), 0).a;
}

/// A nearby bank along the mean facet's ray, or the cloudy sky behind
/// it. Alpha is confidence. The clear sky takes over beyond the frame.
fn reflectedLight(place: vec3f, way: vec3f, spread: f32) -> vec4f {
  let size = vec2f(textureDimensions(reflectedScene));
  let near = 1.0 - smoothstep(450.0, 1800.0, length(place));
  if (size.x <= 1.0 || near <= 0.0) {
    return vec4f(0.0);
  }
  let start = projected(frame.viewProjection * vec4f(place, 1.0));
  let end = frame.viewProjection * vec4f(place + 4000.0 * way, 1.0);
  if (end.w <= FRAME_NEAR) {
    return vec4f(0.0);
  }
  let finish = projected(end);
  let delta = finish - start;
  var at = finish.xy;
  var confidence =
    near * (1.0 - smoothstep(240.0, REFLECT_BELOW, frame.zenith.w));
  var low = 0.0;
  var hit = false;
  // Concentrate the steps at the water's edge. Refine the first crossing
  // against unfiltered depth so the sky between trunks stays infinitely far.
  for (var i = 1; i <= REFLECTION_STEPS; i++) {
    let step = f32(i) / f32(REFLECTION_STEPS);
    var high = step * step;
    let ray = start + high * delta;
    if (any(abs(ray.xy - 0.5) >= vec2f(0.5))) {
      return vec4f(0.0);
    }
    if (reflectedDepth(ray.xy, size) > ray.z * 1.005) {
      for (var j = 0; j < 4; j++) {
        let mid = 0.5 * (low + high);
        let probe = start + mid * delta;
        if (reflectedDepth(probe.xy, size) > probe.z) {
          high = mid;
        } else {
          low = mid;
        }
      }
      let bank = start + high * delta;
      at = bank.xy;
      // Reject foreground occluders and hits on the water's own pixel.
      let offset = reflectedDepth(at, size) / bank.z - 1.0;
      confidence *=
        (1.0 - smoothstep(0.08, 0.4, offset)) * smoothstep(
          0.5,
          2.0,
          length((at - start.xy) * size),
        );
      hit = true;
      break;
    }
    low = high;
  }
  let edge = min(at, 1.0 - at);
  confidence *= smoothstep(0.0, 0.075, min(edge.x, edge.y));
  // The lamp discs already have analytic glitter. Clamp their radiance
  // in the captured sky and spread the reflection across unresolved waves.
  let radius = clamp(spread * length((at - start.xy) * size), 0.35, 3.5);
  let tap = radius / size;
  var colour = vec3f(0.0);
  for (var i = 0; i < 4; i++) {
    let point = at + (vec2f(f32(i & 1), f32(i >> 1)) - 0.5) * tap;
    colour +=
      min(
        textureSampleLevel(reflectedScene, reflectionFilter, point, 0.0).rgb,
        vec3f(10.0),
      );
  }
  return vec4f(colour * 0.25, confidence * select(0.75, 1.0, hit));
}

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

/// What a bed returning `bed` of its light, under `column` metres of water,
/// sends back up to the surface along a ray `through` metres long in the
/// water, of the light `sun`, `moon` and the sky's `fill` send into water
/// facing `normal`, mixed into the open water's own `under` by how much of the
/// bed still shows.
fn overBed(
  under: vec3f,
  bed: vec3f,
  column: f32,
  through: f32,
  sun: vec3f,
  moon: vec3f,
  fill: vec3f,
  normal: vec3f,
) -> vec3f {
  let lit =
    bed * ((entering(sun, normal, frame.sun.xyz) + entering(
      moon,
      normal,
      frame.moon.xyz,
    )) * kept(column / SUN_SINKS) + fill * kept(column));
  let shows = smoothstep(BED_SHOWS, 0.5 * BED_SHOWS, column);
  return
    mix(
      under,
      lit * kept(through) + under * (vec3f(1.0) - kept(1.5 * through)),
      shows,
    );
}

/// Water and the lamps over it: what the water sends the eye, and the light
/// the sun, the moon and the sky's fill each show on a white face there.
struct WaterLit {
  water: vec3f,
  sun: vec3f,
  moon: vec3f,
  fill: vec3f,
}

/// The light water at `place`, metres about the eye, sends the eye from a
/// surface whose mean faces `normal`, stirred by `waves` in the frame
/// `lobes` (y along the normal, x and z level), `column` metres deep over a
/// bed returning `bed`; none of it seen through the air yet.
fn waterLight(
  place: vec3f,
  normal: vec3f,
  lobes: mat3x3f,
  waves: Waves,
  column: f32,
  bed: vec3f,
) -> WaterLit {
  let toEye = -normalize(place);
  // At the horizon the eye's line lies in the mean surface, or under it by
  // a tile's sag, where a facet's seen area has no meaning: the eye is held
  // a little above it.
  let level = toEye * lobes;
  let eyeward = normalize(vec3f(level.x, max(level.y, LOWEST_EYE), level.z));

  let lift = dot(normal, frame.sun.xyz);
  let fill = seaSkyFill(lift);
  let facets = facetsOf(waves, eyeward);
  var sky = vec3f(0.0);
  var share = 0.0;
  var shown = 0.0;
  for (var i = 0; i < FACETS; i++) {
    let facet = facets[i];
    sky += facet.mirrors * seaSky(lobes * facet.bounce, fill);
    share += facet.mirrors;
    shown += facet.area;
  }
  shown = max(shown, 1e-4);
  sky /= shown;
  share /= shown;
  let reflection =
    reflectedLight(
      place,
      lobes * facets[1].bounce,
      sqrt(max(0.0, waves.spread.x + waves.spread.y)),
    );
  sky = mix(sky, reflection.rgb * share, reflection.a);

  let height = max(frame.zenith.w + dot(place, frame.zenith.xyz), 0.0);
  let sun =
    seaSunLight(lift)
      * risen(normal, frame.sun.xyz)
      * sunThrough(place, height);
  let moon = seaMoonLight(lift) * risen(normal, frame.moon.xyz);
  let falling =
    entering(sun, normal, frame.sun.xyz)
      + entering(moon, normal, frame.moon.xyz)
      + fill;
  let glitter =
    sun * glint(waves, eyeward, frame.sun.xyz * lobes, shown) + moon
      * MOON_GLITTER
      * glint(waves, eyeward, frame.moon.xyz * lobes, shown);
  // Away from a bright bed the body scatters much less light than
  // the sky overhead. Leave the glints and the reflected bank intact.
  var under = upwelling(falling) * vec3f(0.58, 0.47, 0.4);
  if (column < BED_SHOWS) {
    // The ray's cosine to the vertical once the surface has bent it.
    let glancing = 1.0 - eyeward.y * eyeward.y;
    let sinks = sqrt(1.0 - glancing / (WATER_INDEX * WATER_INDEX));
    under =
      overBed(under, bed, column, column / sinks, sun, moon, fill, normal);
  }
  let body = (1.0 - share) * nightPaled(under);
  return WaterLit(sky + body + glitter, sun, moon, fill);
}
