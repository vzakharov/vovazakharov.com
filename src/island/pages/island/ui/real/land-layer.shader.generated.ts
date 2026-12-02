// Generated from land-layer.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { FRAME_BLOCK, LAMPS } from '@/island/shared/frame';

import { LAND_CONSTANTS } from './land-constants';

export const LAND_LAYER = wgsl(
  'island/pages/island/ui/real/land-layer',
  /* wgsl */ `
struct LandVertex {
  /// Metres about the tile's centre.
  @location(0) position: vec3f,
  /// The height the vertex is coloured by, metres above the sea.
  @location(1) level: f32,
  @location(2) normal: vec4f,
  /// The shares of forest cover, sand and bare shore rock under the vertex.
  @location(3) cover: vec4f,
  /// The piece's own: its centre in metres about the eye, and in w what its
  /// clip depth is scaled by, under one for a stand-in drawn behind.
  @location(4) piece: vec4f,
}

struct LandVarying {
  @builtin(position) clip: vec4f,
  /// Metres about the eye.
  @location(0) about: vec3f,
  @location(1) level: f32,
  @location(2) normal: vec3f,
  @location(3) cover: vec3f,
}

@vertex
fn landVertex(vertex: LandVertex) -> LandVarying {
  var out: LandVarying;
  out.about = vertex.position + vertex.piece.xyz;
  out.clip = frame.viewProjection * vec4f(out.about, 1.0);
  out.clip.z *= vertex.piece.w;
  out.level = vertex.level;
  out.normal = vertex.normal.xyz;
  out.cover = vertex.cover.xyz;
  return out;
}

/// The ground's colour \`level\` metres above the sea, by its stops.
fn groundColour(level: f32) -> vec3f {
  var colour = GROUND_STOPS[0].rgb;
  for (var i = 1; i < GROUND_STOP_COUNT; i++) {
    let below = GROUND_STOPS[i - 1].w;
    let stop = GROUND_STOPS[i];
    colour =
      mix(
        colour,
        stop.rgb,
        clamp((level - below) / (stop.w - below), 0.0, 1.0),
      );
  }
  return colour;
}

@fragment
fn landFragment(in: LandVarying) -> @location(0) vec4f {
  let normal = normalize(in.normal);
  return
    vec4f(
      matteUnderLamps(groundColour(in.level), normal, LAND_IRRADIANCE),
      1.0,
    );
}
`,
  FRAME_BLOCK,
  LAMPS,
  LAND_CONSTANTS,
);
