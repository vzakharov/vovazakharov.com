// Generated from glass-stage.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { CORE } from '@/cube/entities/theme';

import { GLASS_PART_NUMBERS } from './glass-parts';
import { LENS_STAGE } from './lens-stage.shader.generated';
import { VERTEX } from './vertex';

export const GLASS_STAGE = wgsl(
  'cube/pages/cube/lib/glass-stage',
  /* wgsl */ `
@group(1) @binding(0) var picture: texture_2d<f32>;
@group(1) @binding(1) var marquee: texture_2d<f32>;
@group(1) @binding(2) var tubeSampler: sampler;
/// The picture's own light, all of it run together.
@group(1) @binding(3) var<uniform> thrown: vec4f;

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

/// \`drawn\` at \`uv\`, \`across\` dots of it to a pixel: its dots with soft edges
/// where they are larger than a pixel, and all that a pixel covers where they
/// are smaller, so that a far glass does not glitter.
fn seenOn(drawn: texture_2d<f32>, uv: vec2f, across: vec2f) -> vec3f {
  let size = vec2f(textureDimensions(drawn));
  let dots = uv * size;
  let edge = floor(dots - 0.5) + 0.5;
  let between = dots - edge;
  let width = clamp(across, vec2f(0.55), vec2f(1.0));
  let snapped = edge + clamp((between - 0.5) / width + 0.5, vec2f(0.0), vec2f(1.0));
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
  let across = max(footprint * size, vec2f(1e-4));
  let shown = seenOn(picture, uv, across);
  let dots = uv * size;
  let lines = 1.0 - smoothstep(0.2, 0.5, across.y);
  let scan = 1.0 - 0.34 * lines * cos(TURN * dots.y);
  let stripes = 0.3 * (1.0 - smoothstep(0.1, 0.3, across.x));
  let mask =
    1.0
      + stripes
        * cos(TURN * (dots.x - vec3f(0.17, 0.5, 0.83)));
  let shade = 1.0 - 0.22 * dot(off * off, off * off) * 0.5;
  // What the glass itself scatters, so that black is not quite black.
  let haze = thrown.rgb * 0.05 + vec3f(0.0025, 0.003, 0.004);
  return (shown * scan * mask * 1.75 * shade + haze) * rim;
}

/// The panel at \`tex\`, two lamps lying behind it.
fn panelLight(tex: vec2f, footprint: vec2f) -> vec3f {
  let across = footprint * vec2f(textureDimensions(marquee));
  let shown = seenOn(marquee, tex, max(across, vec2f(1e-4)));
  let lamp = abs(abs(tex.y - 0.5) - 0.2);
  let ends = smoothstep(0.0, 0.06, tex.x) * smoothstep(0.0, 0.06, 1.0 - tex.x);
  let behind = (0.7 + 0.6 * exp(-lamp * lamp * 40.0)) * mix(0.55, 1.0, ends);
  return (shown * 1.5 + vec3f(0.012)) * behind;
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
  let pool = across * (1.0 - away) * (1.0 - away) * smoothstep(-0.05, 0.1, away);
  let share = select(0.17 - 0.11 * away, 0.16 * pool, in.paint == POOL_PART);
  // Eyes used to the dark find a dim glass's light sooner than a bright one's.
  let found = 0.5 / (0.12 + max(thrown.r, max(thrown.g, thrown.b)));
  return vec4f(thrown.rgb * share * found, 0.0);
}
`,
  VERTEX,
  LENS_STAGE,
  GLASS_PART_NUMBERS,
  CORE,
);
