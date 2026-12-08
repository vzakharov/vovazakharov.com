// Generated from tree-place.wgsl by `pnpm shaders:codegen`. Edit the
// source, not here — the vet run regenerates this file and fails when it had to.

import { wgsl } from '@/gpu/shared/shader';

import { TREE_CONSTANTS } from './tree-constants';

export const TREE_PLACE = wgsl(
  'island/pages/island/ui/real/trees/tree-place',
  /* wgsl */ `
/// The blocks drawn this frame, by slot: each one's centre in metres about
/// the eye, and in w the reach of its tier.
struct TreeBlocks {
  at: array<vec4f, TREE_BLOCK_SLOTS>,
}

@group(1) @binding(0) var<uniform> treeBlocks: TreeBlocks;

struct TreeInstance {
  /// The foot in metres about the block's centre; w is the tree's share of
  /// the band its tier thins over.
  @location(4) foot: vec4f,
  /// Up the trunk, as long as the tree is tall; w is its girth.
  @location(5) up: vec4f,
  /// The cosine and sine of its spin, its tint and its shade.
  @location(6) turn: vec4f,
  /// The block's slot, and the tree's shape.
  @location(7) slot: vec4f,
}

/// An instance placed: its foot in metres about the eye, the three axes its
/// mesh's unit space maps onto, and how much of it is drawn, 1 whole to 0
/// gone.
struct TreePlaced {
  foot: vec3f,
  across: vec3f,
  up: vec3f,
  side: vec3f,
  away: f32,
  shown: f32,
}

fn placeTree(instance: TreeInstance) -> TreePlaced {
  let block = treeBlocks.at[u32(instance.slot.x)];
  var placed: TreePlaced;
  placed.foot = block.xyz + instance.foot.xyz;
  placed.away = length(placed.foot);
  let tall = length(instance.up.xyz);
  let axis = instance.up.xyz / tall;
  let level =
    normalize(
      cross(
        select(vec3f(0.0, 0.0, 1.0), vec3f(1.0, 0.0, 0.0), abs(axis.z) > 0.95),
        axis,
      ),
    );
  let other = cross(axis, level);
  let wide = tall * instance.up.w;
  let across = level * instance.turn.x + other * instance.turn.y;
  placed.across = across * wide;
  placed.up = instance.up.xyz;
  placed.side = cross(across, axis) * wide;
  let goneAt =
    block.w * (TREE_THINS_FROM + (1.0 - TREE_THINS_FROM) * instance.foot.w);
  placed.shown = step(placed.away, goneAt);
  return placed;
}

/// A point of the tree's unit space in metres about the eye. A tree is drawn
/// at its own size or folded into its foot, never between: the tier thins out
/// tree by tree, each at a distance of its own.
fn treePoint(placed: TreePlaced, unit: vec3f) -> vec3f {
  return
    placed.foot + (placed.across * unit.x
      + placed.up * unit.y
      + placed.side * unit.z) * placed.shown;
}

/// A normal of the tree's unit space in the world's axes: the tree is as wide
/// as its girth says, so its normals lean the other way by as much.
fn treeNormal(placed: TreePlaced, girth: f32, unit: vec3f) -> vec3f {
  return
    normalize(
      normalize(placed.across) * unit.x / girth
        + normalize(placed.up) * unit.y
        + normalize(placed.side) * unit.z / girth,
    );
}
`,
  TREE_CONSTANTS,
);
