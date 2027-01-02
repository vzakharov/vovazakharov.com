// The frame's mirrors filled in. Each pixel the scene left a mirror at walks
// the reflection out through the scene's own depth until it passes behind
// what the scene shows, and takes the light there, blurred as far as the
// surface is rough. Where the walk leaves the screen, runs out or is hidden,
// the lamps' light the scene left stands in, faded in over the screen's edge
// and the walk's last stretch so neither shows a seam. Water standing in a room
// is a mirror and a pane at once, so the frame is seen through it here.

import super::reflection_numbers::SIGHT;
import super::flood::{BENDS, Flood, MASK, leaning, through, wading, webbed};
import package::gpu::shared::view::sight_line::sightThrough;
import package::nature::shared::water::water_light::fresnel;

struct View {
  viewProjection: mat4x4f,
  /// From clip space back to the frame the mesh is in.
  inverse: mat4x4f,
  /// The eye, and how many metres one unit of the frame is.
  eye: vec4f,
  /// The screen in pixels, focal length (zero without walkers), top blur level.
  size: vec4f,
  flood: Flood,
}

@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var scene: texture_2d<f32>;
@group(0) @binding(2) var mirror: texture_2d<f32>;
@group(0) @binding(3) var plane: texture_2d<f32>;
@group(0) @binding(4) var blurSampler: sampler;

/// Steps of the walk, and halvings that close in on what it passed behind.
const STEPS = 24;
const CLOSING = 6;
/// How many times its own length the walk's last halving may lie behind a
/// face it met: a face seen edge-on hides much depth in one pixel.
const SLANT = 8.0;
/// The longest walk, in metres.
const REACH = 14.0;
/// How far behind what the scene shows the walk may be, past its own step,
/// and still be taken for having struck it, in metres.
const THICK = 0.4;
/// The share of a distance the scene's half-float depth cannot tell apart.
const BLUNT = 0.004;
/// Pixels the walk goes before anything can hide it.
const LEAVING = 2.0;
/// What `behind` says of a point off the screen.
const OFF = -1e9;
/// Levels below the one a blur that wide would pick: a level is a box, and
/// a box blurs harder than an edge spread that wide.
const SHARPEN = 1.0;
/// Units of the frame past a face of the water at which what is seen through
/// it is looked for, where that is no nearer.
const BEYOND = 0.35;
/// Samples along the blur's long side, and the longest it runs, as a share
/// of the screen's height.
const TAPS = 5;
const LONGEST = 0.15;

/// Where `p` lands on the screen, 0 to 1 from the top left; z is 0 for a
/// point behind the eye.
fn onScreen(p: vec3f) -> vec3f {
  let clip = view.viewProjection * vec4f(p, 1.0);
  if (clip.w <= 1e-5) {
    return vec3f(0.0);
  }
  let ndc = clip.xy / clip.w;
  return vec3f(ndc.x * 0.5 + 0.5, 0.5 - ndc.y * 0.5, 1.0);
}

/// Metres from the eye to what the scene shows at `texel`, `SIGHT` where
/// it holds infinity or no number, which would spread through every sum.
fn metresAt(texel: vec2i) -> f32 {
  let metres = textureLoad(scene, texel, 0).a;
  return select(SIGHT, metres, metres < SIGHT);
}

fn onFrame(texel: vec2i) -> vec2i {
  return clamp(texel, vec2i(0), vec2i(view.size.xy) - 1);
}

/// Where the point `t` units along the walk lands, and how many metres it
/// lies behind what the scene shows there, past what the scene's depth can
/// tell apart: negative in front, `OFF` off the screen. Within `LEAVING`
/// pixels of `origin`, where the walk set out, it is always in front: a
/// pixel of a floor seen along its length spans more depth than the walk's
/// first steps climb, so the floor there would hide the walk from itself.
fn behind(
  start: vec3f,
  ray: vec3f,
  t: f32,
  origin: vec2f,
  stepMetres: f32,
) -> vec4f {
  let q = start + ray * t;
  let at = onScreen(q);
  if (at.z == 0.0 || any(at.xy < vec2f(0.0)) || any(at.xy > vec2f(1.0))) {
    return vec4f(at.xy, OFF, 0.0);
  }
  if (length((at.xy - origin) * view.size.xy) < LEAVING) {
    return vec4f(at.xy, -1.0, 0.0);
  }
  let far = length(q - view.eye.xyz) * view.eye.w;
  let texel = onFrame(vec2i(at.xy * view.size.xy));
  // A walker closer to the eye than this step can hide a room on screen
  // while the reflected ray passes behind them.
  if (view.size.z > 0.0) {
    let walker = -textureLoad(mirror, texel, 0).a;
    if (walker > 0.0 && far - walker <= stepMetres + 0.02) {
      return vec4f(at.xy, far - walker, -1.0);
    }
  }
  let shown = metresAt(texel);
  return vec4f(at.xy, far - shown - (BLUNT * shown + 0.01), 1.0);
}

/// The walk from `start`, seen at `origin`, along `ray`: where on the
/// screen it struck, how many units it ran (negative for a walker), and
/// how far to trust it, 0 where it struck nothing.
fn walk(start: vec3f, ray: vec3f, origin: vec2f) -> vec4f {
  let reach = REACH / view.eye.w;
  var before = 0.0;
  for (var i = 1; i <= STEPS; i++) {
    // Steps lengthen with the walk: short beside the surface it leaves, as
    // long as a far wall's detail on the screen at its end.
    let share = f32(i) / f32(STEPS);
    let t = reach * share * share;
    let stepMetres = (t - before) * view.eye.w;
    let out = behind(start, ray, t, origin, stepMetres);
    if (out.z == OFF) {
      return vec4f(0.0);
    }
    if (out.z > 0.0) {
      var near = before;
      var far = t;
      var hit = out;
      for (var k = 0; k < CLOSING; k++) {
        let mid = 0.5 * (near + far);
        let probe = behind(start, ray, mid, origin, stepMetres);
        if (probe.z > 0.0) {
          far = mid;
          hit = probe;
        } else {
          near = mid;
        }
      }
      // Closed in on a face it met, the walk ends just behind it; still far
      // behind what is shown, it passed behind something standing in front.
      if (hit.z > (far - near) * view.eye.w * SLANT + THICK) {
        return vec4f(0.0);
      }
      let at = hit.xy;
      let edge = min(min(at.x, 1.0 - at.x), min(at.y, 1.0 - at.y));
      let trust =
        smoothstep(0.0, 0.08, edge) * (1.0 - smoothstep(0.6, 1.0, far / reach));
      return vec4f(at, hit.w * far, trust);
    }
    before = t;
  }
  return vec4f(0.0);
}

/// Where on the screen the middle of `texel` is.
fn uvAt(texel: vec2i) -> vec2f {
  return (vec2f(texel) + 0.5) / view.size.xy;
}

/// The way from the eye through `uv` on the screen, unit length.
fn sightAt(uv: vec2f) -> vec3f {
  return sightThrough(view.inverse, view.eye.xyz, uv);
}

/// What the scene shows at `texel`, as a point of the frame.
fn shownAt(texel: vec2i) -> vec3f {
  let at = onFrame(texel);
  return view.eye.xyz + sightAt(uvAt(at)) * (metresAt(at) / view.eye.w);
}

/// Metres the face shown at `texel` runs across one pixel along `axis`,
/// taken toward the neighbour on the same face, the nearer of the two.
fn stride(texel: vec2i, axis: vec2i) -> f32 {
  let p = shownAt(texel);
  let ahead = length(shownAt(texel + axis) - p);
  let back = length(shownAt(texel - axis) - p);
  return max(min(ahead, back) * view.eye.w, 1e-4);
}

/// The scene at `uv` blurred `soft` metres across the face it shows there,
/// as a rough mirror shows it: a face seen aslant blurs along its slant in
/// fewer pixels than across, so the blur is a level as sharp as its short
/// side, drawn out by taps along its long one.
fn blurred(uv: vec2f, soft: f32) -> vec3f {
  let texel = vec2i(uv * view.size.xy);
  let spread =
    soft / vec2f(stride(texel, vec2i(1, 0)), stride(texel, vec2i(0, 1)));
  let short = min(spread.x, spread.y);
  let long = min(max(spread.x, spread.y), LONGEST * view.size.y);
  // No sharper than the gap between taps, so they run together.
  let level =
    clamp(
      log2(max(max(short, long / f32(TAPS)), 1.0)) - SHARPEN,
      0.0,
      view.size.w,
    );
  let way =
    select(vec2f(0.0, 1.0), vec2f(1.0, 0.0), spread.x > spread.y)
      * long
      / view.size.xy;
  var sum = vec3f(0.0);
  for (var j = 0; j < TAPS; j++) {
    let off = (f32(j) / f32(TAPS - 1) - 0.5) * way;
    sum += textureSampleLevel(scene, blurSampler, uv + off, level).rgb;
  }
  return sum / f32(TAPS);
}

/// Only the room has blur levels. A tap outside the walker sees that room.
fn walkerLight(uv: vec2f, soft: f32, room: vec3f) -> vec3f {
  let pixel = uv * view.size.xy;
  let centre = textureLoad(mirror, onFrame(vec2i(pixel)), 0);
  let radius = 0.25 * soft * view.size.y * view.size.z / -centre.a;
  if (radius < 0.5) {
    return centre.rgb;
  }
  var sum = centre.rgb;
  const neighbours = 4;
  let axes =
    array<vec2f, neighbours>(
      vec2f(1, 0),
      vec2f(-1, 0),
      vec2f(0, 1),
      vec2f(0, -1),
    );
  for (var i = 0; i < neighbours; i++) {
    let at = vec2i(pixel + axes[i] * radius);
    let sample = textureLoad(mirror, onFrame(at), 0);
    sum += select(room, sample.rgb, sample.a < 0.0);
  }
  return sum / f32(neighbours + 1);
}

/// What the walk `struck`, a walker or the room, blurred `soft` metres.
fn struckLight(struck: vec4f, soft: f32) -> vec3f {
  let room = blurred(struck.xy, soft);
  if (struck.z < 0.0) {
    return walkerLight(struck.xy, soft, room);
  }
  return room;
}

/// The scene at `texel`, its mirror filled in.
fn mirrored(texel: vec2i) -> vec4f {
  let lit = textureLoad(scene, texel, 0);
  let left = textureLoad(mirror, texel, 0);
  if (left.a < 0.0) {
    return vec4f(left.rgb, -left.a);
  }
  if (left.a == 0.0) {
    return lit;
  }
  let facing = textureLoad(plane, texel, 0);
  let uv = uvAt(texel);
  let sight = sightAt(uv);
  let start = view.eye.xyz + sight * (metresAt(texel) / view.eye.w);
  let struck = walk(start, reflect(sight, normalize(facing.xyz)), uv);
  var shown = left.rgb;
  if (struck.w > 0.0) {
    let soft = facing.w * abs(struck.z) * view.eye.w;
    shown = mix(left.rgb, struckLight(struck, soft), struck.w);
  }
  return vec4f(lit.rgb + left.a * shown, lit.a);
}

/// Metres from the eye to whoever or whatever is shown at `texel`.
fn nearestAt(texel: vec2i) -> f32 {
  let walker = -textureLoad(mirror, texel, 0).a;
  return select(metresAt(texel), walker, walker > 0.0);
}

/// How much light there is about the eye: the whole frame's, run together.
fn about() -> f32 {
  var sum = vec3f(0.0);
  for (var i = 0; i < 4; i++) {
    let at = vec2f(0.25) + 0.5 * vec2f(f32(i & 1), f32(i >> 1u));
    sum += textureSampleLevel(scene, blurSampler, at, view.size.w).rgb;
  }
  return dot(sum * 0.25, vec3f(0.2126, 0.7152, 0.0722));
}

/// What is shown at `texel`, seen through the water from where the sight to
/// it is `enters` metres long to where that is `leaves`.
fn inWater(texel: vec2i, enters: f32, leaves: f32, body: vec3f) -> vec3f {
  let light = mirrored(texel);
  let at = view.eye.xyz + sightAt(uvAt(texel)) * (light.a / view.eye.w);
  let lit = light.rgb * webbed(view.flood, at);
  return through(view.flood, lit, min(light.a, leaves) - enters, body);
}

/// Where on the screen a sight through `uv` lands that goes on from `on` by
/// `bent`, `far` units more: bent less the nearer the edge of the screen, past
/// which nothing is known.
fn aside(uv: vec2f, on: vec3f, bent: vec3f, far: f32) -> vec2f {
  let at = onScreen(on + bent * min(far, BEYOND));
  let edge = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
  return mix(uv, at.xy, at.z * smoothstep(0.0, 0.2, edge));
}

/// The scene at `texel`, seen through the water that stands in it.
fn flooded(texel: vec2i) -> vec4f {
  let unit = view.eye.w;
  let uv = uvAt(texel);
  let sight = sightAt(uv);
  let wade = wading(view.flood, view.eye.xyz, sight, unit);
  let shown = nearestAt(texel) / unit;
  if (wade.leaves <= wade.enters || shown <= wade.enters) {
    return mirrored(texel);
  }
  let body = view.flood.tint.rgb * about() * 2.2;
  let isUnder = wade.enters * unit <= MASK * 1.001;
  if (isUnder && shown <= wade.leaves) {
    return vec4f(inWater(texel, 0.0, shown * unit, body), shown * unit);
  }
  // Out of the water, or into it, through one face.
  let crosses = select(wade.enters, wade.leaves, isUnder);
  let on = view.eye.xyz + sight * crosses;
  let calm = select(wade.inBy, -wade.outBy, isUnder);
  let face =
    select(
      leaning(view.flood, on, wade.inBy),
      -leaning(view.flood, on, wade.outBy),
      isUnder,
    );
  let slowed = select(1.0 / BENDS, BENDS, isUnder);
  let bent = refract(sight, face, slowed);
  // From under water all of it is mirrored but what comes in overhead.
  let steep = dot(bent, bent) > 0.0;
  let cosine = select(dot(-sight, face), dot(bent, -face), isUnder);
  let share = select(1.0, fresnel(cosine), steep);
  var light = vec3f(0.0);
  var metres = shown * unit;
  if (share < 1.0) {
    let far = shown - crosses;
    var seen = onFrame(vec2i(aside(uv, on, bent, far) * view.size.xy));
    if (nearestAt(seen) < crosses * unit) {
      seen = texel;
    }
    // As far off as through water at rest, and that between the texels: a lens
    // that draws a line where depth breaks would draw one round each ripple.
    let still = aside(uv, on, refract(sight, calm, slowed), far);
    let walker =
      -textureLoad(mirror, onFrame(vec2i(still * view.size.xy)), 0).a;
    let rests =
      select(
        textureSampleLevel(scene, blurSampler, still, 0.0).a,
        walker,
        walker > 0.0,
      );
    metres = select(metres, rests, rests > crosses * unit);
    if (isUnder) {
      let over = mirrored(seen);
      let beyond = view.eye.xyz + sight * (over.a / unit);
      light = over.rgb * webbed(view.flood, beyond);
    } else {
      light = inWater(seen, crosses * unit, wade.leaves * unit, body);
    }
  }
  let struck = walk(on, reflect(sight, face), uv);
  var back = body;
  if (struck.w > 0.0) {
    let ran = abs(struck.z) * unit;
    var there = struckLight(struck, 0.035 * ran);
    if (isUnder) {
      there = through(view.flood, there, ran, body);
    }
    back = mix(body, there, struck.w);
  }
  light = mix(light, back, share);
  if (isUnder) {
    light = through(view.flood, light, crosses * unit, body);
  }
  return vec4f(light, metres);
}

@fragment
fn reflectionMain(@builtin(position) pixel: vec4f) -> @location(0) vec4f {
  let texel = vec2i(pixel.xy);
  if (view.flood.corner.w > 0.0) {
    return flooded(texel);
  }
  return mirrored(texel);
}
