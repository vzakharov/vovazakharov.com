// Generated from glass-stage.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { CORE } from '@/cube/entities/theme';

import { GLASS_PART_NUMBERS } from '../../../machines';
import { LENS_STAGE, VERTEX } from '../../../mesh';

export const GLASS_STAGE = wgsl(
  'cube/pages/cube/painter/glasses/lib/glass-stage',
  /* wgsl */ `
@group(1) @binding(0) var picture: texture_2d<f32>;
@group(1) @binding(1) var marquee: texture_2d<f32>;
@group(1) @binding(2) var tubeSampler: sampler;
@group(1) @binding(3) var<uniform> shining: Shining;

/// How a machine shines.
struct Shining {
  /// The picture's own light, all of it run together.
  thrown: vec3f,
  /// How far on the machine is, 0 to 1.
  on: f32,
  /// 1 for an eye spared whatever jumps and flashes, to which a machine coming
  /// on only grows brighter.
  plainly: f32,
  /// The rest is the way its tube comes on, as \`Waking\` has it.
  dotSize: f32,
  lineTilt: f32,
  dawdle: f32,
  struckAt: vec2f,
  warmth: f32,
  isUpright: f32,
}

/// A full turn, in radians.
const TURN = 6.28318531;

/// What the scene pass takes: light and how far off it is, then the mirror a
/// glass is and the plane it reflects off.
struct Tube {
  @location(0) light: vec4f,
  @location(1) mirror: vec4f,
  @location(2) plane: vec4f,
}

/// The most taps a pixel takes along each side where it covers many dots.
const MOST_TAPS = 6.0;

/// How many dots of \`drawn\` a pixel taking in \`footprint\` of it covers each way.
fn dotsAcross(drawn: texture_2d<f32>, footprint: vec2f) -> vec2f {
  return max(footprint * vec2f(textureDimensions(drawn)), vec2f(1e-4));
}

/// \`drawn\` at \`uv\`, \`across\` dots of it to a pixel: its dots with soft edges
/// where they are larger than a pixel, and all that a pixel covers where they
/// are smaller, so that a far glass does not glitter.
fn seenOn(drawn: texture_2d<f32>, uv: vec2f, across: vec2f) -> vec3f {
  let size = vec2f(textureDimensions(drawn));
  let dots = uv * size;
  let edge = floor(dots - 0.5) + 0.5;
  let between = dots - edge;
  let width = clamp(across, vec2f(0.55), vec2f(1.0));
  let snapped =
    edge + clamp((between - 0.5) / width + 0.5, vec2f(0.0), vec2f(1.0));
  // A tap already takes in two dots a side.
  let taps = clamp(ceil(across * 0.5), vec2f(1.0), vec2f(MOST_TAPS));
  var sum = vec3f(0.0);
  for (var i = 0.0; i < taps.x; i += 1.0) {
    for (var j = 0.0; j < taps.y; j += 1.0) {
      let off = (vec2f(i, j) + 0.5) / taps - 0.5;
      let at = select(snapped, dots + off * across, taps > vec2f(1.0));
      let shown = textureSampleLevel(drawn, tubeSampler, at / size, 0.0).rgb;
      sum += pow(shown, vec3f(2.2));
    }
  }
  return sum / (taps.x * taps.y);
}

/// The face's normal at \`off\` from its middle, -1 to 1 each way, as a tube's
/// face bulges.
fn bulging(in: Varying, off: vec2f) -> vec3f {
  let p1 = dpdx(in.position);
  let p2 = dpdy(in.position);
  let t1 = dpdx(in.tex);
  let t2 = dpdy(in.tex);
  let turn = sign(t1.x * t2.y - t2.x * t1.y);
  let across = normalize((p1 * t2.y - p2 * t1.y) * turn + vec3f(1e-12));
  let down = normalize((p2 * t1.x - p1 * t2.x) * turn + vec3f(1e-12));
  return normalize(in.normal + 0.16 * (across * off.x + down * off.y));
}

fn farOf(in: Varying) -> f32 {
  return length(in.position - uniforms.eye.xyz) * ROOM.x;
}

/// How far on the machine is, 0 to 1, at the pace of its own beam.
fn beamOn() -> f32 {
  return pow(shining.on, shining.dawdle);
}

/// How far the beam of a tube coming on has opened, across and up, 0 to 1: a
/// dot, drawn out to a line, which then opens onto the picture.
fn opened() -> vec2f {
  let drawn = smoothstep(0.2, 0.42, beamOn());
  let parted = smoothstep(0.48, 0.82, beamOn());
  let across = vec2f(drawn * drawn, parted * parted);
  return select(across, across.yx, shining.isUpright == 1.0);
}

/// How bright a tube coming on is beside one that is on: its beam spends on a
/// little of the glass what it will on all of it, and settles once it has.
fn flaring() -> f32 {
  let struck = smoothstep(0.0, 0.05, beamOn());
  return struck * (1.0 + 2.4 * (1.0 - smoothstep(0.5, 1.0, beamOn())));
}

/// The light of a tube coming on at \`bent\`, -1 to 1 each way: the picture
/// pressed into as much of the glass as the beam has opened to, white while
/// that is hardly any, with what the glass spreads of it all round.
fn beamLight(bent: vec2f, footprint: vec2f) -> vec3f {
  let far = opened();
  let open = mix(vec2f(0.012, 0.014) * shining.dotSize, vec2f(1.0), far);
  // Where it struck and how it leans are made up for as it takes the glass.
  let off = bent - shining.struckAt * (1.0 - far);
  let lean = shining.lineTilt * (1.0 - min(far.x, far.y));
  let level = off + lean * vec2f(off.y, -off.x);
  let past = max(abs(level) - open, vec2f(0.0));
  let soft = max(footprint * 2.0, vec2f(0.006));
  let edge = 1.0 - smoothstep(vec2f(0.0), soft, past);
  let pressed = clamp(level / open, vec2f(-1.0), vec2f(1.0)) * 0.5 + 0.5;
  let across = dotsAcross(picture, footprint / open);
  let white =
    mix(vec3f(0.66, 0.88, 1.0), vec3f(1.0, 0.84, 0.62), shining.warmth);
  let bare = 1.0 - smoothstep(0.55, 0.9, beamOn());
  let drawn = mix(seenOn(picture, pressed, across), white, bare);
  let spread = exp(-length(past * vec2f(1.0, 0.75)) * 16.0) * bare * 0.3;
  return (drawn * edge.x * edge.y + white * spread) * flaring();
}

/// A tube's picture at \`tex\`: bent as its face is, in lines and stripes of
/// phosphor where the eye is near enough to tell them, their mean light where
/// it is not.
fn tubeLight(tex: vec2f, footprint: vec2f) -> vec3f {
  let size = vec2f(textureDimensions(picture));
  let off = tex * 2.0 - 1.0;
  let bent = off * (1.0 + 0.028 * off.yx * off.yx) * 1.012;
  let corner = max(abs(bent) - vec2f(0.94), vec2f(0.0));
  let rim = 1.0 - smoothstep(0.035, 0.06, length(corner * vec2f(1.0, 0.8)));
  let uv = bent * 0.5 + 0.5;
  let across = dotsAcross(picture, footprint);
  var shown: vec3f;
  if (shining.on < 1.0 && shining.plainly == 0.0) {
    shown = beamLight(bent, footprint);
  } else {
    shown = seenOn(picture, uv, across) * shining.on;
  }
  let dots = uv * size;
  let lines = 1.0 - smoothstep(0.2, 0.5, across.y);
  let scan = 1.0 - 0.34 * lines * cos(TURN * dots.y);
  let stripes = 0.3 * (1.0 - smoothstep(0.1, 0.3, across.x));
  let mask = 1.0 + stripes * cos(TURN * (dots.x - vec3f(0.17, 0.5, 0.83)));
  let shade = 1.0 - 0.22 * dot(off * off, off * off) * 0.5;
  // What the glass itself scatters, so that black is not quite black.
  let haze = (shining.thrown * 0.05 + vec3f(0.0025, 0.003, 0.004)) * shining.on;
  return (shown * scan * mask * 2.05 * shade + haze) * rim;
}

/// How bright the panel's lamps are beside ones long on: they blink twice
/// before they catch.
fn catching() -> f32 {
  if (shining.plainly == 1.0) {
    return shining.on;
  }
  let on = beamOn();
  let first = step(0.14, on) - step(0.2, on);
  let second = step(0.38, on) - step(0.5, on);
  return
    0.35 * first
      + 0.6 * second
      + step(0.64, on) * mix(0.7, 1.0, smoothstep(0.64, 1.0, on));
}

/// The panel at \`tex\`, two lamps lying behind it.
fn panelLight(tex: vec2f, footprint: vec2f) -> vec3f {
  let shown = seenOn(marquee, tex, dotsAcross(marquee, footprint));
  let lamp = abs(abs(tex.y - 0.5) - 0.2);
  let ends = smoothstep(0.0, 0.06, tex.x) * smoothstep(0.0, 0.06, 1.0 - tex.x);
  let behind = (0.7 + 0.6 * exp(-lamp * lamp * 40.0)) * mix(0.55, 1.0, ends);
  return (shown * 1.9 + vec3f(0.012)) * behind * catching();
}

@fragment
fn glassFragment(in: Varying) -> Tube {
  let footprint = fwidth(in.tex);
  let off = in.tex * 2.0 - 1.0;
  let isPanel = in.paint == MARQUEE_PART;
  let normal = select(bulging(in, off), normalize(in.normal), isPanel);
  let tube = tubeLight(in.tex, footprint);
  let light = select(tube, panelLight(in.tex, footprint), isPanel);
  let sight = normalize(in.position - uniforms.eye.xyz);
  let along = pow(1.0 - max(dot(normal, -sight), 0.0), 5.0);
  let strength = select(0.05 + 0.6 * along, 0.02 + 0.3 * along, isPanel);
  return
    Tube(
      vec4f(light, farOf(in)),
      vec4f(vec3f(0.012), strength),
      vec4f(normal, 0.02),
    );
}

/// The light a glass throws, laid over what it falls on: a pool on the floor
/// before it, or a sheen on its own panel. What it falls on keeps its distance
/// and its mirror.
@fragment
fn thrownFragment(in: Varying) -> @location(0) vec4f {
  let away = in.tex.y;
  let across = 1.0 - smoothstep(0.1, 1.0, abs(in.tex.x * 2.0 - 1.0));
  let pool =
    across * (1.0 - away) * (1.0 - away) * smoothstep(-0.05, 0.1, away);
  let share = select(0.17 - 0.11 * away, 0.16 * pool, in.paint == POOL_PART);
  // Eyes used to the dark find a dim glass's light sooner than a bright one's.
  let light = shining.thrown;
  let found = 0.5 / (0.12 + max(light.r, max(light.g, light.b)));
  let reached = smoothstep(0.45, 0.85, beamOn());
  let level = select(reached * flaring(), shining.on, shining.plainly == 1.0);
  return vec4f(light * share * found * level, 0.0);
}
`,
  VERTEX,
  LENS_STAGE,
  GLASS_PART_NUMBERS,
  CORE,
);
