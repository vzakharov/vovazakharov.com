// Generated from ink-stage.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { LENS_STAGE } from '../../../mesh';

export const INK_STAGE = wgsl(
  'cube/pages/cube/painter/ink/lib/ink-stage',
  /* wgsl */ `
/// A piece of a line in the eye's frame: its ends, the way its sheet faces,
/// and its pen: half its width, how much it hides, and over 0 where only an
/// eye the sheet faces sees it.
struct Piece {
  @location(0) start: vec3f,
  @location(1) end: vec3f,
  @location(2) facing: vec3f,
  @location(3) pen: vec3f,
}

struct Wet {
  @builtin(position) clip: vec4f,
  /// How far along the piece from its start, and how far off it.
  @location(0) at: vec2f,
  /// The piece's length, half its width, and how much it hides.
  @location(1) @interpolate(flat) line: vec3f,
}

/// What the scene pass takes of ink: the share of the light it hides, of a
/// room's and of a walker's alike.
struct Hidden {
  @location(0) room: vec4f,
  @location(1) walker: vec4f,
}

/// The most of the light behind it any ink hides: it is ink, not a hole.
const DARKEST = 0.985;

/// How large a pixel is at \`p\`, in the units of the frame.
fn pixelAt(p: vec3f) -> f32 {
  let m = uniforms.viewProjection;
  let far = (m * vec4f(p, 1.0)).w;
  let focal = length(vec3f(m[0].y, m[1].y, m[2].y));
  return 2.0 * abs(far) / (focal * uniforms.clock.w);
}

@vertex
fn inkVertex(@builtin(vertex_index) corner: u32, ink: Piece) -> Wet {
  var out: Wet;
  let half = ink.pen.x;
  let sight = uniforms.eye.xyz - ink.start;
  if (ink.pen.z > 0.0 && dot(ink.facing, sight) <= 0.0) {
    // Behind the eye, all its corners in one place: nothing is drawn.
    out.clip = vec4f(0.0, 0.0, 0.0, -1.0);
    return out;
  }
  let long = distance(ink.start, ink.end);
  // A dot has no way to run, and any will do.
  let level =
    select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(ink.facing.y) > 0.9);
  let way =
    select(
      normalize(cross(ink.facing, level)),
      (ink.end - ink.start) / max(long, 1e-12),
      long > 1e-9,
    );
  let side = cross(ink.facing, way);
  let isEnd = (corner & 1u) == 1u;
  let p = select(ink.start, ink.end, isEnd);
  // Room for the soft edge, wider on a sheet seen aslant.
  let slant = abs(dot(normalize(sight), ink.facing));
  let reach = half + 1.5 * pixelAt(p) / max(slant, 0.1);
  // Ink that hides all may run into the next piece of its line with a round
  // end; fainter ink would show twice as dark where the two meet.
  let past = select(0.0, reach, ink.pen.y >= 1.0);
  let along = select(-past, long + past, isEnd);
  let off = select(-reach, reach, corner >= 2u);
  out.clip =
    uniforms.viewProjection * vec4f(ink.start + way * along + side * off, 1.0);
  out.at = vec2f(along, off);
  out.line = vec3f(long, half, ink.pen.y);
  return out;
}

@fragment
fn inkFragment(in: Wet) -> Hidden {
  let long = in.line.x;
  let half = in.line.y;
  let away = vec2f(in.at.x - clamp(in.at.x, 0.0, long), in.at.y);
  let far = length(away);
  let way = away / max(far, 1e-12);
  // How much further off the line the next pixel is.
  let soft =
    max(length(vec2f(dot(dpdx(in.at), way), dot(dpdy(in.at), way))), 1e-9);
  // The share of a pixel's width the line covers, however thin it is.
  let cover =
    clamp((half - far) / soft + 0.5, 0.0, 1.0) - clamp(
      (-half - far) / soft + 0.5,
      0.0,
      1.0,
    );
  // A piece with round ends is drawn past them, over pixels it is too short to
  // fill.
  let whole =
    select(1.0, min((long + 2.0 * half) / soft, 1.0), in.line.z >= 1.0);
  let hidden = vec4f(0.0, 0.0, 0.0, cover * whole * in.line.z * DARKEST);
  return Hidden(hidden, hidden);
}
`,
  LENS_STAGE,
);
