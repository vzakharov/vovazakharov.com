// Generated from near-lights.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { CORE } from '@/cube/entities/theme';

import { LENS_STAGE } from './lens-stage.shader.generated';

export const NEAR_LIGHTS = wgsl(
  'cube/pages/cube/mesh/lib/near-lights',
  /* wgsl */ `
/// A burning body's fire. Nothing shades it, so past a wall it still reaches
/// what faces it, and it dies out a little over a room away.
fn firelight(at: vec3f, normal: vec3f) -> vec3f {
  let to = (uniforms.fire.xyz - at) * ROOM.x;
  let d2 = dot(to, to);
  let span = max(1.0 - d2 / (1.7 * ROOM.x * ROOM.x), 0.0);
  let facing = max(dot(normal, to) / sqrt(d2 + 1e-6), 0.0);
  return
    vec3f(2.6, 1.02, 0.2) * (uniforms.fire.w
      * facing
      * span
      * span
      / (0.6 + 0.35 * d2));
}

/// A match's light on something white a metre off, facing it.
const MATCHLIGHT = vec3f(1.0, 0.5, 0.18);

/// The flame in the viewer's hand: next to the eye, so whatever the eye sees
/// it lights, with no shadow to be seen.
fn matchlight(at: vec3f, normal: vec3f) -> vec3f {
  if (uniforms.glow.w <= 0.0) {
    return vec3f(0.0);
  }
  let to = (uniforms.glow.xyz - (at - uniforms.eye.xyz)) * ROOM.x;
  let d2 = dot(to, to);
  let facing = max(dot(normal, to / sqrt(d2)), 0.0);
  // The hands that hold it are too close for the law that lights a room.
  return MATCHLIGHT * (uniforms.glow.w * facing / (0.35 + d2));
}

/// How strong a tunnel's bulb is that gives its full light, and a station's
/// lamps at the mouth of it.
const BULB_LIGHT = 16.0;
const MOUTH_LIGHT = 14.0;

/// The bulbs along a tunnel and the lamps at its mouths. Nothing shades them
/// either.
fn bulblight(at: vec3f, normal: vec3f) -> vec3f {
  var sum = vec3f(0.0);
  for (var nth = 0; nth < BULBS; nth++) {
    let bulb = uniforms.bulbs[nth];
    if (bulb.w == 0.0) {
      break;
    }
    let to = (bulb.xyz - at) * ROOM.x;
    let d2 = dot(to, to);
    let facing = max(dot(normal, to) / sqrt(d2 + 1e-6), 0.0);
    let light =
      select(
        MOUTH_LIGHT * vec3f(0.88, 1.0, 0.81),
        BULB_LIGHT * vec3f(1.0, 0.56, 0.22),
        bulb.w > 0.0,
      );
    sum += light * (abs(bulb.w) * facing / (0.5 + d2));
  }
  return sum;
}

/// 1 between \`span.x\` and \`span.y\`, 0 past them, \`blur\` across at either edge.
fn softly(at: f32, span: vec2f, blur: f32) -> f32 {
  return
    smoothstep(span.x - blur, span.x + blur, at) * (1.0 - smoothstep(
      span.y - blur,
      span.y + blur,
      at,
    ));
}

/// What falls out through a carriage's windows and open doors on a point \`off\`
/// it, in metres: ahead of its middle, above a platform's top, and to its right.
fn windowlight(train: TrainLight, off: vec3f, normal: vec3f) -> f32 {
  let side = sign(off.z);
  let away = abs(off.z);
  if (away <= train.measures.x || away > 9.0 || abs(off.x) > 9.0) {
    return 0.0;
  }
  // Lit from the middle of its ceiling: where what comes here leaves its side,
  // and how much the rest of its lamps blur that.
  let out = train.measures.x / away;
  let high = mix(train.measures.y, off.y, out);
  let blur = 0.03 + 0.55 * (1.0 - out);
  let along = abs(off.x);
  let panes =
    (softly(along, train.spans.xy, blur) + softly(
      along,
      train.spans.zw,
      blur,
    )) * softly(high, train.band.xy, 0.03 + 0.25 * (1.0 - out));
  let isOpen = select(train.band.z, train.band.w, side > 0.0);
  let wide = train.measures.w * isOpen;
  let doors =
    min(1.0, 4.0 * isOpen)
      * softly(along, train.measures.z + vec2f(-wide, wide), blur)
      * softly(high, vec2f(0.0, 1.85), 0.1);
  let to = vec3f(0.0, train.measures.y - off.y, -off.z);
  let facing = max(dot(normal, normalize(to)), 0.0);
  return max(panes, doors) * facing / (0.5 + 0.22 * away * away);
}

/// What a train's headlamps throw: most of it straight ahead, as far as its
/// tunnel is straight; past that the tunnel alone glows with it.
fn beamlight(train: TrainLight, at: vec3f, normal: vec3f) -> vec3f {
  let off = (at - train.beam.xyz) * ROOM.x;
  let ahead = dot(off, train.beamWay.xyz);
  if (ahead <= 0.0 || train.beam.w <= 0.0) {
    return vec3f(0.0);
  }
  let d2 = dot(off, off) + 0.01;
  let way = off / sqrt(d2);
  let straight = ahead / sqrt(d2);
  let reach = train.beamWay.w;
  let isSeen = 1.0 - smoothstep(0.8 * reach, reach, ahead);
  let thrown = pow(straight, 60.0) + 0.03 * pow(straight, 5.0);
  let facing = max(dot(normal, -way), 0.0);
  let past = max(ahead - 0.8 * reach, 0.0);
  let hazed = 1.6e-5 * exp(-past / 14.0) * (1.0 - exp(-ahead / 12.0));
  return
    train.beamLight.rgb * (train.beam.w * (isSeen
      * thrown
      * facing
      / (2.0 + d2) + hazed));
}

/// The trains near by.
fn trainlight(at: vec3f, normal: vec3f) -> vec3f {
  var sum = vec3f(0.0);
  for (var nth = 0; nth < TRAINS; nth++) {
    let train = uniforms.trains[nth];
    let many = i32(train.glow.w);
    if (many == 0) {
      break;
    }
    var fallen = 0.0;
    for (var coach = 0; coach < min(many, COACHES); coach++) {
      let stands = train.coaches[coach];
      let ahead = vec3f(stands.z, 0.0, stands.w);
      let right = vec3f(-stands.w, 0.0, stands.z);
      let to = (at - vec3f(stands.x, 0.0, stands.y)) * ROOM.x;
      let off = vec3f(dot(to, ahead), to.y, dot(to, right));
      let facing = vec3f(dot(normal, ahead), normal.y, dot(normal, right));
      fallen += windowlight(train, off, facing);
    }
    sum += train.glow.rgb * fallen + beamlight(train, at, normal);
  }
  return sum;
}
`,
  LENS_STAGE,
  CORE,
);
