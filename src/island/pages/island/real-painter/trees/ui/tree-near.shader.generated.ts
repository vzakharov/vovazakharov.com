// Generated from tree-near.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { FRAME_BLOCK } from '@/island/shared/frame';

import { TREE_LIGHT } from './tree-light.shader.generated';
import { TREE_PLACE } from './tree-place.shader.generated';
import { TREE_SURFACE } from './tree-surface.shader.generated';

export const TREE_NEAR = wgsl(
  'island/pages/island/real-painter/trees/ui/tree-near',
  /* wgsl */ `
struct TreeVertex {
  /// In the tree's own space: one unit tall, y up.
  @location(0) position: vec3f,
  @location(1) normal: vec3f,
  @location(2) uv: vec2f,
  /// The material, the share of the sky reaching the vertex, how far the
  /// wind moves it, and its card's own number.
  @location(3) made: vec4f,
}

struct TreeVarying {
  @builtin(position) clip: vec4f,
  /// Metres about the eye.
  @location(0) about: vec3f,
  @location(1) normal: vec3f,
  @location(2) uv: vec2f,
  /// The material, the sky's share and the card's number.
  @location(3) @interpolate(flat) made: vec2f,
  @location(4) open: f32,
  @location(5) @interpolate(flat) tint: vec3f,
}

/// How far the wind carries a point that moves all the way, as a share of
/// the tree's height.
const SWAY = 0.012;

@vertex
fn treeVertex(vertex: TreeVertex, instance: TreeInstance) -> TreeVarying {
  let placed = placeTree(instance);
  // Each tree in its own time, a slow lean with a quicker shiver on it.
  let beat = frame.clock.x * 0.9 + instance.turn.z * 40.0;
  let gust =
    vec3f(
      sin(beat) + 0.4 * sin(beat * 2.7 + vertex.made.w * 6.0),
      0.0,
      cos(beat * 0.8),
    );
  var out: TreeVarying;
  out.about = treePoint(placed, vertex.position + gust * vertex.made.z * SWAY);
  out.clip = frame.viewProjection * vec4f(out.about, 1.0);
  out.normal = treeNormal(placed, instance.up.w, vertex.normal);
  out.uv = vertex.uv;
  out.made = vertex.made.xw;
  out.open = vertex.made.y;
  out.tint = treeTint(instance.turn.z, instance.turn.w);
  return out;
}

@fragment
fn treeFragment(in: TreeVarying) -> @location(0) vec4f {
  let surface = treeSurface(in.made.x, in.uv, in.made.y, in.tint);
  // The edge of a leaf a pixel wide, whatever the distance: coverage does the rest.
  let cover =
    clamp(
      (surface.cover - 0.5) / max(fwidth(surface.cover), 0.001) + 0.5,
      0.0,
      1.0,
    );
  if (cover < 0.02) {
    discard;
  }
  let colour =
    treeLit(surface.albedo, in.made.x, normalize(in.normal), in.open, in.about);
  return vec4f(colour, cover);
}
`,
  FRAME_BLOCK,
  TREE_LIGHT,
  TREE_PLACE,
  TREE_SURFACE,
);
