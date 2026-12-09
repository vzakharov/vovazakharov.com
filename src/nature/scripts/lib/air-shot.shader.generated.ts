// Generated from air-shot.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { AIR_LIGHT } from '@/nature/shared/air';

export const AIR_SHOT = wgsl(
  'nature/scripts/lib/air-shot',
  /* wgsl */ `
/// Which lens a shot is drawn through.
const SHOT_DOME = 0u;
const SHOT_PANORAMA = 1u;
const SHOT_RIDGES = 2u;

struct Shot {
  /// The frame's size, pixels.
  size: vec2f,
  kind: u32,
  /// What the film multiplies radiance by.
  exposure: f32,
  /// A dome's reach from its centre and whether it looks up (1) or down (-1);
  /// a panorama's half height and the elevation of its middle. Radians.
  lens: vec4f,
  /// The distances of the ridges, metres.
  ridges: vec4f,
}

@group(0) @binding(0) var<uniform> shot: Shot;

const SHOT_PI = 3.14159265;
/// The cosine of the sun's disc's edge to its centre, and its solid angle.
const SUN_EDGE = 0.9999892;
const SUN_SOLID = 6.79e-5;
/// What the bare planet returns of the light on it, and a ridge's rock.
const PLANET_ALBEDO = 0.15;
const RIDGE_ALBEDO = 0.03;

@vertex
fn shotCorner(@builtin(vertex_index) index: u32) -> @builtin(position) vec4f {
  let corner = vec2f(f32(index & 1u), f32(index >> 1u)) * 4.0 - 1.0;
  return vec4f(corner, 0.0, 1.0);
}

/// The direction at \`turn\` round up from the sun's bearing and \`lift\` above level.
fn aimed(turn: f32, lift: f32) -> vec3f {
  let side = cross(air.up, air.sunward);
  return
    cos(lift) * (cos(turn) * air.sunward + sin(turn) * side) + sin(
      lift,
    ) * air.up;
}

/// The radiance of a matte face lying level on the planet where \`dir\` meets
/// it \`far\` metres off, as the eye sees it through the air.
fn planetSeen(dir: vec3f, far: f32, albedo: f32) -> vec3f {
  let normal = normalize(air.up * (air.ground + air.height) + dir * far);
  let sunCosine = dot(normal, air.sun);
  let lit =
    airSunlight(0.0, sunCosine) * max(sunCosine, 0.0) + airSkylight(
      0.0,
      sunCosine,
    );
  let reach = airReach(dir, far);
  return lit * albedo / SHOT_PI * reach.kept + reach.glow;
}

/// The sky down \`dir\` with the sun's disc in it, or the planet where it is in the way.
fn seen(dir: vec3f) -> vec3f {
  let far = airToGround(dir);
  if (far >= 0.0) {
    return planetSeen(dir, far, PLANET_ALBEDO);
  }
  let disc = select(0.0, 1.0 / SUN_SOLID, dot(dir, air.sun) > SUN_EDGE);
  return airSky(dir) + disc * air.light * airKept(air.height, dot(dir, air.up));
}

/// A ridge of dark rock \`far\` metres off, standing level with the eye's
/// horizon and a few degrees above it, seen down \`dir\`.
fn ridgeSeen(dir: vec3f, far: f32) -> vec3f {
  let ground = airToGround(dir);
  if (ground >= 0.0 && ground < far) {
    return planetSeen(dir, ground, PLANET_ALBEDO);
  }
  let lit =
    airSunlight(air.height, air.lift) * 0.5 + airSkylight(air.height, air.lift);
  let reach = airReach(dir, far);
  return lit * RIDGE_ALBEDO / SHOT_PI * reach.kept + reach.glow;
}

fn shotRadiance(at: vec2f) -> vec3f {
  let unit = at / shot.size;
  if (shot.kind == SHOT_DOME) {
    let off = unit * 2.0 - 1.0;
    let angle = length(off) * shot.lens.x;
    if (length(off) > 1.0) {
      return vec3f(0.0);
    }
    return
      seen(aimed(atan2(off.y, off.x), shot.lens.y * (0.5 * SHOT_PI - angle)));
  }
  if (shot.kind == SHOT_PANORAMA) {
    let lift = shot.lens.y + (1.0 - 2.0 * unit.y) * shot.lens.x;
    return seen(aimed((unit.x - 0.5) * 2.0 * SHOT_PI, lift));
  }
  let panel = min(u32(unit.x * 4.0), 3u);
  let across = fract(unit.x * 4.0);
  let lift = radians(mix(12.0, -4.0, unit.y));
  let dir = aimed(radians(90.0 + (across - 0.5) * 30.0), lift);
  let crest = radians(2.5 + 1.5 * cos(across * 3.0 * SHOT_PI));
  if (lift < crest) {
    return ridgeSeen(dir, shot.ridges[panel]);
  }
  return seen(dir);
}

/// The cube's daylight lens: its exposure's film curve and display gamma.
fn filmed(light: vec3f) -> vec3f {
  let knee = 1.0;
  let x = min(light, vec3f(knee));
  let curve = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
  let tail =
    1.0 - (1.0 - curve) * pow(
      vec3f(knee) / max(light, vec3f(knee)),
      vec3f(0.6),
    );
  return pow(clamp(tail, vec3f(0.0), vec3f(1.0)), vec3f(1.0 / 2.2));
}

@fragment
fn shotFilm(@builtin(position) at: vec4f) -> @location(0) vec4f {
  return vec4f(filmed(shotRadiance(at.xy) * shot.exposure), 1.0);
}

/// The clear sky alone, unfilmed, over a grid of directions: across, the turn
/// from the sun's bearing over half a circle; up, the elevation from level to
/// straight up.
@fragment
fn shotProbe(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let unit = floor(at.xy) / (shot.size - 1.0);
  return vec4f(airSky(aimed(unit.x * SHOT_PI, unit.y * 0.5 * SHOT_PI)), 1.0);
}
`,
  AIR_LIGHT,
);
