/// <reference types="@webgpu/types" />

import type { CanDispose } from '@/kernel/shared/typings';

import type { Boards, BoardTextures } from './board-textures';
import { type Drawn, drawnOf, drawRuns } from './drawn';

/** Boards on the GPU, each with its texture. */
export type BoardsDrawn = CanDispose & {
  /** Replaces the boards drawn; their floors must be prepared. */
  upload: (boards: readonly Boards[]) => void;
  /** Draws them, over group 0 as the pass has it set. */
  draw: (pass: GPURenderPassEncoder) => void;
};

/**
 * No boards on `device` yet, each to be drawn by `pipelineOf` its floor. It
 * disposes of `textures` with itself.
 */
export function createBoardsDrawn(
  device: GPUDevice,
  textures: BoardTextures,
  pipelineOf: (n: number) => GPURenderPipeline,
): BoardsDrawn {
  let hung: Array<Drawn & { group: GPUBindGroup }> = [];
  const take = (next: typeof hung): void => {
    for (const { buffer } of hung) buffer.destroy();
    hung = next;
  };
  return {
    upload: (boards) => {
      take(
        boards.flatMap((board) => {
          const drawn = drawnOf(device, board.scenery, pipelineOf);
          return drawn === null
            ? []
            : [{ ...drawn, group: textures.groupOf(board) }];
        }),
      );
      textures.keepOnly(new Set(boards.map(({ id }) => id)));
    },
    draw: (pass) => {
      for (const board of hung) {
        pass.setBindGroup(1, board.group);
        drawRuns(pass, board);
      }
    },
    dispose: () => {
      take([]);
      textures.dispose();
    },
  };
}
