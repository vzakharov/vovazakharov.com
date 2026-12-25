/// <reference types="@webgpu/types" />

import type { CanDispose } from '@/kernel/shared/typings';

import type { Scenery } from '../lib/mesh';
import type { Boards, BoardTextures } from './board-textures';
import { type Drawn, drawnOf, drawRuns } from './drawn';
import type { Glasses } from './glasses';
import type { Programs } from './programs';

/**
 * The rooms of one place on the GPU: what they are made of, what moves in them
 * and their boards. Every floor uploaded must be prepared.
 */
export type Stage = CanDispose & {
  /** Replaces the rooms drawn. */
  upload: (scenery: Scenery) => void;
  /** Replaces what moves among the rooms, drawn with them. */
  uploadMoving: (scenery: Scenery, walkers: Scenery) => void;
  /** Replaces the boards, drawn after the rooms. */
  uploadBoards: (boards: readonly Boards[]) => void;
  /** The live glasses of the machines among the rooms. */
  glasses: Glasses;
  /** Whether anybody walks among the rooms. */
  isWalked: () => boolean;
  /** Draws all of it, seen through `group`. */
  draw: (pass: GPURenderPassEncoder, group: GPUBindGroup) => void;
};

/** An empty stage on `device`, which disposes of `textures` and `glasses` with itself. */
export function createStage(
  device: GPUDevice,
  programOf: Programs['of'],
  textures: BoardTextures,
  glasses: Glasses,
): Stage {
  const drawn = (
    scenery: Scenery,
    kind: 'faces' | 'boards' | 'walkers',
  ): Drawn | null => drawnOf(device, scenery, (n) => programOf(n)[kind]);

  let rooms: Drawn | null = null;
  let moving: Drawn | null = null;
  let walkers: Drawn | null = null;
  let boards: Array<Drawn & { group: GPUBindGroup }> = [];

  return {
    upload: (scenery) => {
      const next = drawn(scenery, 'faces');
      rooms?.buffer.destroy();
      rooms = next;
    },
    uploadMoving: (scenery, people) => {
      const next = drawn(scenery, 'faces');
      moving?.buffer.destroy();
      moving = next;
      walkers?.buffer.destroy();
      walkers = drawn(people, 'walkers');
    },
    uploadBoards: (next) => {
      const made = next.flatMap((board) => {
        const hung = drawn(board.scenery, 'boards');
        return hung === null
          ? []
          : [{ ...hung, group: textures.groupOf(board) }];
      });
      for (const { buffer } of boards) buffer.destroy();
      boards = made;
      textures.keepOnly(new Set(next.map(({ id }) => id)));
    },
    glasses,
    isWalked: () => walkers !== null,
    draw: (pass, group) => {
      pass.setBindGroup(0, group);
      if (rooms !== null) drawRuns(pass, rooms);
      if (moving !== null) drawRuns(pass, moving);
      for (const board of boards) {
        pass.setBindGroup(1, board.group);
        drawRuns(pass, board);
      }
      glasses.draw(pass, group);
      if (walkers !== null) drawRuns(pass, walkers);
    },
    dispose: () => {
      rooms?.buffer.destroy();
      moving?.buffer.destroy();
      walkers?.buffer.destroy();
      for (const { buffer } of boards) buffer.destroy();
      textures.dispose();
      glasses.dispose();
    },
  };
}
