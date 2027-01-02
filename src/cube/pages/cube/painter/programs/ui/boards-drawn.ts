/// <reference types="@webgpu/types" />

import type { PassDrawer } from '@/gpu/shared/frame';

import type { Worn } from '@/cube/entities/world';

import type { Boards, BoardTextures } from '../../../mesh';
import { type Drawn, drawnOf, drawRuns } from './drawn';

/** Boards on the GPU, each with its texture, drawn over group 0 as the pass has it set. */
export type BoardsDrawn = PassDrawer & {
  /** Replaces the boards drawn; their floors must be prepared. */
  upload: (boards: readonly Boards[]) => void;
};

/**
 * No boards on `device` yet, each to be drawn by `pipelineOf` its floor and
 * dress. It disposes of `textures` with itself.
 */
export function createBoardsDrawn(
  device: GPUDevice,
  textures: BoardTextures,
  pipelineOf: (worn: Worn) => GPURenderPipeline,
): BoardsDrawn {
  let hung: Array<Drawn & { scenery: Boards['scenery']; group: GPUBindGroup }> =
    [];
  const take = (next: typeof hung): void => {
    const kept = new Set(next.map(({ buffer }) => buffer));
    for (const { buffer } of hung) if (!kept.has(buffer)) buffer.destroy();
    hung = next;
  };
  return {
    upload: (boards) => {
      take(
        boards.flatMap((board) => {
          const { scenery } = board;
          // While one sheet bulges, all the boards come anew at every frame.
          const drawn =
            hung.find((one) => one.scenery === scenery) ??
            drawnOf(device, scenery, pipelineOf);
          return drawn === null
            ? []
            : [{ ...drawn, scenery, group: textures.groupOf(board) }];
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
