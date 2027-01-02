// Generated from lens-stage.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { CORE } from '@/cube/entities/theme';

export const LENS_STAGE = wgsl(
  'cube/pages/cube/mesh/lib/lens-stage',
  /* wgsl */ `
/// How many bulbs light a frame at the most.
const BULBS = 16;

/// How many trains light a frame at the most, and how many carriages one has.
const TRAINS = 2;
const COACHES = 5;

/// The light a train throws. What is told of a carriage is in metres of its
/// own, ahead from its middle, up from a platform's top and to its right.
struct TrainLight {
  /// What falls out through its windows, and how many carriages it has, 0
  /// where there is no train.
  glow: vec4f,
  /// Its windows: from where to where the two in half a carriage are, the
  /// other half having the same.
  spans: vec4f,
  /// How high they begin and end, and how far its doors are open, left and
  /// right of the way its line goes, from 0 to 1.
  band: vec4f,
  /// How far its side is from its middle, how high its lamps hang, where its
  /// doorways are, and half of how wide.
  measures: vec4f,
  /// Where its headlamps are, in the eye's frame, and how strong.
  beam: vec4f,
  /// Which way they shine, and how many metres of tunnel they see down.
  beamWay: vec4f,
  beamLight: vec4f,
  /// Its carriages in the eye's frame: where the middle of each is, and the
  /// way the line goes there, east and south.
  coaches: array<vec4f, COACHES>,
}

struct Uniforms {
  viewProjection: mat4x4f,
  /// The eye, in its own frame.
  eye: vec4f,
  /// Seconds into the shared clock's hour, which hour, and the screen's size.
  clock: vec4f,
  /// What the outside's lens is set to: its exposure, how far the eyelids
  /// are open, 0 shut to 1, and how far indoors the eye is, 0 to 1.
  lens: vec4f,
  /// The state the eye is in: how far a drowsy one darkens the frame's
  /// corners, 0 not at all, and how absorbed it is, as a \`Lens\` has it.
  state: vec4f,
  /// A burning body's fire: where it is in the eye's frame, and in \`w\` how
  /// strong, 0 where nothing burns.
  fire: vec4f,
  /// The flame in the viewer's hand: from the eye to it, in the eye's own
  /// frame, and its strength, 0 where there is none.
  glow: vec4f,
  /// The restroom with a player's drawing up, by its column and row as a
  /// \`Surf\` has them, both below 0 where there is none, and in \`z\` the share of
  /// their light its lamps have left.
  lamps: vec4f,
  /// The bulbs of the tunnels near by, nearest first: where each is in the
  /// eye's frame, and in \`w\` the share of its full light it gives, a lamp of a
  /// station's below 0 and 0 after the last.
  bulbs: array<vec4f, BULBS>,
  /// The trains near by.
  trains: array<TrainLight, TRAINS>,
}

@group(0) @binding(0) var<uniform> uniforms: Uniforms;

/// \`colour\` at \`uv\`, darkened towards the corners as far as the drowsy eye
/// says: what hides the blur a turn brings in at the frame's edge.
fn vignetted(colour: vec3f, uv: vec2f) -> vec3f {
  let out = length(uv - 0.5) * 1.25;
  return colour * (1.0 - uniforms.state.x * smoothstep(0.35, 1.0, out));
}

fn lensOf(at: vec4f) -> Lens {
  var l: Lens;
  l.pixel = at.xy;
  l.size = uniforms.clock.zw;
  l.uv = at.xy / l.size;
  l.time = uniforms.clock.x;
  l.hour = u32(uniforms.clock.y);
  l.absorbed = uniforms.state.y;
  return l;
}
`,
  CORE,
);
