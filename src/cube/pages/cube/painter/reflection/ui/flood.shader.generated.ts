// Generated from flood.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { CAUSTICS } from '@/nature/shared/water';

export const FLOOD = wgsl(
  'cube/pages/cube/painter/reflection/ui/flood',
  /* wgsl */ `
/// Water on the whole floor of one room, which has a face of its own in each
/// doorway, as if glass held it back.
struct Flood {
  /// The north-west corner of that floor in the frame, and the floor's side,
  /// 0 where no water stands.
  corner: vec4f,
  /// The colour white light comes to over two sides of the floor, and how deep
  /// it is, in such sides.
  tint: vec4f,
  /// The clock's seconds; the corners of the room a slanted wall cuts off,
  /// the first of them by the lowest bit; metres to a side.
  stands: vec4f,
}

/// The stretch of a sight that is in the water, in units along it, and the
/// faces it comes in and goes out by, each by the way that looks.
struct Wade {
  enters: f32,
  leaves: f32,
  inBy: vec3f,
  outBy: vec3f,
}

/// Metres before the eye at which a sight begins: the water's top crosses the
/// view as a line, as it does on a mask.
const MASK = 0.06;
/// The share of light a metre of it scatters out of its way.
const CLOUDS = 0.15;
/// What light is slowed by in water.
const BENDS = 1.333;

/// How far the top is from level at \`p\`, in metres about the room, at \`t\`
/// seconds, and how it leans there, by ripples that each go their own way.
fn rippling(p: vec2f, t: f32) -> vec3f {
  const COUNT = 6;
  // What each turns by a metre and a second, and how high it is, in metres.
  let ripples =
    array<vec4f, COUNT>(
      vec4f(1.7, 0.6, 1.9, 0.013),
      vec4f(-1.1, 2.6, 2.6, 0.009),
      vec4f(4.1, -3.2, 3.6, 0.0045),
      vec4f(-5.3, -4.4, 4.4, 0.0032),
      vec4f(2.3, 8.7, 5.5, 0.0018),
      vec4f(-12.1, 5.9, 7.4, 0.0009),
    );
  var out = vec3f(0.0);
  for (var i = 0; i < COUNT; i++) {
    let ripple = ripples[i];
    let turn = dot(ripple.xy, p) + ripple.z * t + f32(i * i);
    out += vec3f(sin(turn), ripple.xy * cos(turn)) * ripple.w;
  }
  return out;
}

/// \`p\` of the frame in metres about the flooded room.
fn aboutRoom(flood: Flood, p: vec3f) -> vec3f {
  return (p - flood.corner.xyz) / flood.corner.w * flood.stands.z;
}

/// \`wade\` cut short by the face whose plane a sight meets \`past\` beyond at
/// its eye, going further past by \`gains\` a unit; \`facing\` is out of the water.
fn cutShort(wade: Wade, past: f32, gains: f32, facing: vec3f) -> Wade {
  var cut = wade;
  let meets = -past / gains;
  if (abs(gains) < 1e-6) {
    cut.leaves = select(cut.leaves, -1.0, past > 0.0);
  } else if (gains > 0.0 && meets < cut.leaves) {
    cut.leaves = meets;
    cut.outBy = facing;
  } else if (gains < 0.0 && meets > cut.enters) {
    cut.enters = meets;
    cut.inBy = facing;
  }
  return cut;
}

/// Where \`sight\` from \`eye\` is in the water, \`unit\` metres being one unit of
/// the frame: nowhere where it leaves before it enters. The floor under it is
/// no face of it, since nothing is seen through that.
fn wading(flood: Flood, eye: vec3f, sight: vec3f, unit: f32) -> Wade {
  let start = (eye - flood.corner.xyz) / flood.corner.w;
  let way = sight / flood.corner.w;
  let mask = MASK / unit;
  let metres = flood.stands.z;
  let raised = rippling((start + way * mask).xz * metres, flood.stands.x).x;
  let top = flood.tint.w + raised / metres;
  var wade = Wade(mask, 1e9, vec3f(0.0), vec3f(0.0));
  wade = cutShort(wade, start.y - top, way.y, vec3f(0.0, 1.0, 0.0));
  wade = cutShort(wade, start.x - 1.0, way.x, vec3f(1.0, 0.0, 0.0));
  wade = cutShort(wade, -start.x, -way.x, vec3f(-1.0, 0.0, 0.0));
  wade = cutShort(wade, start.z - 1.0, way.z, vec3f(0.0, 0.0, 1.0));
  wade = cutShort(wade, -start.z, -way.z, vec3f(0.0, 0.0, -1.0));
  let cuts = u32(flood.stands.y);
  for (var corner = 0u; corner < 4u; corner++) {
    if (((cuts >> corner) & 1u) == 1u) {
      // The corners go clockwise from the south-east one.
      let east = corner == 0u || corner == 3u;
      let out =
        vec3f(select(-1.0, 1.0, east), 0.0, select(-1.0, 1.0, corner < 2u));
      let past = dot(start - 0.5, out) - 0.5;
      wade = cutShort(wade, past, dot(way, out), out * sqrt(0.5));
    }
  }
  return wade;
}

/// The face looking \`facing\` as it leans at \`p\` of the frame: the top's
/// ripples run down the water's sides too.
fn leaning(flood: Flood, p: vec3f, facing: vec3f) -> vec3f {
  let at = aboutRoom(flood, p);
  let lean = rippling(at.xz + at.y * vec2f(0.4, 0.3), flood.stands.x).yz;
  return normalize(facing - vec3f(lean.x, lean.x * lean.y, lean.y));
}

/// \`light\` after \`metres\` of the water, which has \`body\` to show in it where
/// there is nothing else.
fn through(flood: Flood, light: vec3f, metres: f32, body: vec3f) -> vec3f {
  let far = max(metres, 0.0);
  let keeps =
    pow(flood.tint.rgb, vec3f(0.5 * far / flood.stands.z)) * exp(-CLOUDS * far);
  return light * keeps + body * (1.0 - keeps);
}

/// What the light on \`p\` of the frame is multiplied by: the top's web over
/// all that is under it, paler the deeper, and a little of it thrown up.
fn webbed(flood: Flood, p: vec3f) -> f32 {
  let at = aboutRoom(flood, p);
  let under = flood.tint.w * flood.stands.z - at.y;
  // It comes down aslant, so that what stands upright has it too.
  let web = caustics(at.xz + at.y * vec2f(0.62, 0.41), flood.stands.x);
  let thrown = select(0.4, 1.1 * exp(-0.2 * under), under > 0.0);
  let deep = smoothstep(0.0, 0.25, flood.tint.w * flood.stands.z);
  return 1.0 + deep * smoothstep(0.0, 0.05, abs(under)) * thrown * (web - 0.16);
}
`,
  CAUSTICS,
);
