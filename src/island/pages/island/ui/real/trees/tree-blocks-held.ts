import type { FrameView, Stage } from '@/island/shared/frame';
import {
  type CubeCell,
  dot,
  R,
  sub,
  sum,
  unit,
  type Vec3,
} from '@/island/shared/globe';
import { frustumOf } from '@/island/entities/terrain';

import {
  blockCentre,
  blocksAround,
  type ByShape,
  cellsOf,
  DRAWN_HEIGHTS,
  goneShareAt,
  INSTANCE_FLOATS,
  packTrees,
  standingIn,
  tierOf,
  type TreeSpan,
} from '../../../model/tree-blocks';
import {
  cellKey,
  slopeAt,
  tierCell,
  tierReach,
  type Tree,
  TREE_TIERS,
  treesIn,
} from '../../../model/tree-placing';
import type { LayersWorld } from '../tile-tenants';
import { BLOCK_SLOTS } from './tree-constants';

/** Milliseconds a frame of free flight spends rolling trees. */
const ROLL_BUDGET = 3;

/** Blocks whose instances a frame of free flight uploads at most. */
const UPLOADS_A_FRAME = 2;

/** Blocks kept out of reach before the ones longest unseen are let go. */
const KEPT = BLOCK_SLOTS - 160;

type Block = {
  readonly key: number;
  readonly cell: CubeCell;
  readonly tier: number;
  /** What the block's instances are packed about. */
  readonly origin: Vec3;
  readonly slot: number;
  readonly cells: readonly CubeCell[];
  /** What each cell rolled so far, in `cells`' order. */
  readonly rolled: Tree[][];
  /** The instances once every cell is rolled; none of a block with no tree. */
  buffer: GPUBuffer | null;
  packed: TreeSpan | null;
  seen: number;
};

/**
 * A block drawn this frame: its instances, each shape's range in them cut to
 * the trees that may still stand, and how many instances it holds in all.
 */
export type ShownBlock = ByShape & {
  readonly buffer: GPUBuffer;
  readonly trees: number;
};

/**
 * Metres a tree's foot may lie nearer than the block's ball says, the
 * shaders placing it in float32.
 */
const FOOT_SLACK = 1;

/**
 * The trees about the eye as blocks of instances on the GPU. Trees are placed
 * in tiers (`tree-placing`), each drawn out to its own reach; a block is
 * sixteen of a tier's placing cells, rolled a few milliseconds a frame,
 * nearest tier first, and uploaded once whole as one buffer that is never
 * written again — each frame writes only the table of where the blocks lie
 * about the eye. `world` gives the ground the trees stand on, and says when a
 * still is asked for, whose frame rolls everything in reach.
 */
export function heldBlocks({ device, counts }: Stage, world: LayersWorld) {
  const blocks = new Map<number, Block>();
  const free = Array.from(
    { length: BLOCK_SLOTS },
    (_, n) => BLOCK_SLOTS - 1 - n,
  );
  /** Each tier's blocks in reach, and where the eye stood when they were listed. */
  const tiers: Array<{ listed: Block[]; from: Vec3 | null }> = Array.from(
    { length: TREE_TIERS },
    () => ({ listed: [], from: null }),
  );
  let ground = world.ground();
  let stills = world.stills();
  let frame = 0;

  const table = new Float32Array(BLOCK_SLOTS * 4);
  const tableBuffer = device.createBuffer({
    label: 'tree blocks',
    size: table.byteLength,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });

  const letGo = (block: Block) => {
    block.buffer?.destroy();
    blocks.delete(block.key);
    free.push(block.slot);
  };

  const forget = () => {
    for (const block of blocks.values()) letGo(block);
    for (const tier of tiers) {
      tier.listed = [];
      tier.from = null;
    }
  };

  const blockAt = (cell: CubeCell): Block | null => {
    const key = cellKey(cell);
    const known = blocks.get(key);
    if (known !== undefined) return known;
    const slot = free.pop();
    if (slot === undefined) return null;
    const block: Block = {
      key,
      cell,
      tier: tierOf(cell),
      origin: blockCentre(cell),
      slot,
      cells: cellsOf(cell),
      rolled: [],
      buffer: null,
      packed: null,
      seen: frame,
    };
    blocks.set(key, block);
    return block;
  };

  /** Lists again the blocks of every tier the eye has left a quarter-cell behind. */
  const list = (eye: Vec3, over: number) => {
    for (const [tier, held] of tiers.entries()) {
      if (over > tierReach(tier)) {
        held.listed = [];
        held.from = null;
        continue;
      }
      if (
        held.from !== null &&
        Math.hypot(...sub(held.from, eye)) < tierCell(tier) / 4
      ) {
        continue;
      }
      held.from = eye;
      held.listed = blocksAround(unit(eye), tier).flatMap((cell) => {
        const block = blockAt(cell);
        return block === null ? [] : [block];
      });
    }
  };

  /** Rolls what the listed blocks still miss, nearest tier first, and uploads the ones made whole. */
  const roll = (on: NonNullable<typeof ground>, whole: boolean) => {
    const until = whole ? Infinity : performance.now() + ROLL_BUDGET;
    let uploads = whole ? Infinity : UPLOADS_A_FRAME;
    for (const { listed } of tiers) {
      for (const block of listed) {
        if (block.packed !== null) continue;
        while (block.rolled.length < block.cells.length) {
          if (performance.now() >= until) return;
          const cell = block.cells[block.rolled.length];
          if (cell === undefined) break;
          block.rolled.push(treesIn(cell, on));
        }
        if (uploads <= 0) return;
        const { data, ...packed } = packTrees(
          block.rolled,
          block.origin,
          block.slot,
          ({ p, height }) => slopeAt(p, height, on.groundAt),
        );
        block.packed = packed;
        block.rolled.length = 0;
        if (data.length === 0) continue;
        block.buffer = device.createBuffer({
          label: 'tree block',
          size: data.byteLength,
          usage: GPUBufferUsage.VERTEX,
          mappedAtCreation: true,
        });
        new Float32Array(block.buffer.getMappedRange()).set(data);
        block.buffer.unmap();
        counts.uploads += 1;
        counts.uploadBytes += data.byteLength;
        uploads -= 1;
      }
    }
  };

  const trim = () => {
    if (blocks.size <= KEPT) return;
    const stale = [...blocks.values()]
      .filter(({ seen }) => seen < frame)
      .toSorted((a, b) => a.seen - b.seen)
      .slice(0, blocks.size - KEPT);
    for (const block of stale) letGo(block);
  };

  return {
    tableBuffer,
    /**
     * Brings the blocks about the eye of `view` up to date and writes the
     * table; returns the ones to draw.
     */
    prepare: ({
      eye,
      forward,
      up: screenUp,
      fov,
      viewport,
    }: FrameView): ShownBlock[] => {
      frame += 1;
      const now = world.ground();
      if (now !== ground) {
        ground = now;
        forget();
      }
      if (ground === null) return [];
      const still = world.stills() !== stills;
      stills = world.stills();
      const overhead = unit(eye);
      list(eye, Math.hypot(...eye) - R - ground.groundAt(overhead));
      roll(ground, still);
      const { sides } = frustumOf(
        forward,
        screenUp,
        fov,
        viewport.width / viewport.height,
      );
      const shown: ShownBlock[] = [];
      for (const { listed } of tiers) {
        for (const block of listed) {
          block.seen = frame;
          const { buffer, packed, origin, tier, slot } = block;
          if (buffer === null || packed === null) continue;
          const { ranges, shares, bound } = packed;
          const reach = tierReach(tier);
          const offset = sub(origin, eye);
          const middle = sum(offset, bound.centre);
          const nearest = Math.hypot(...middle) - bound.radius - FOOT_SLACK;
          // Every tree of it is gone, or all it draws is out of view.
          const drawn = bound.radius + DRAWN_HEIGHTS * bound.tallest;
          if (
            nearest > reach ||
            sides.some((side) => dot(side, middle) < -drawn)
          ) {
            continue;
          }
          table.set([...offset, reach], slot * 4);
          const least = goneShareAt(nearest, reach);
          shown.push({
            buffer,
            ranges: ranges.map((range) => standingIn(shares, range, least)),
            trees: shares.length,
          });
        }
      }
      trim();
      if (shown.length > 0) {
        device.queue.writeBuffer(tableBuffer, 0, table);
        counts.uploads += 1;
        counts.uploadBytes += table.byteLength;
      }
      return shown;
    },
    dispose: () => {
      forget();
      tableBuffer.destroy();
    },
  };
}

/** Bytes between one instance and the next in a block's buffer. */
export const INSTANCE_BYTES = INSTANCE_FLOATS * Float32Array.BYTES_PER_ELEMENT;
