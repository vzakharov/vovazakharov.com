/// <reference types="@webgpu/types" />

import type { CanDispose, WithId } from '@/kernel/shared/typings';

import type { Grouped } from '@/gpu/shared/shader';

import type { Scenery } from '../lib/mesh';
import type { Boards, Texturing } from './board-textures';
import { type BoardsDrawn, createBoardsDrawn } from './boards-drawn';
import { type Drawn, drawnOf, drawRuns } from './drawn';
import type { Programs } from './programs';

/**
 * The rooms of one place on the GPU: what they are made of, what moves in them
 * and their boards. Every floor uploaded must be prepared.
 */
export type Stage = CanDispose & {
  /** Replaces the rooms drawn. */
  upload: (scenery: Scenery) => void;
  /** Replaces what moves among the rooms, drawn with them, and the badges on who walks there. */
  uploadMoving: (
    scenery: Scenery,
    walkers: Scenery,
    badges: readonly Boards[],
  ) => void;
  /** Replaces the boards, drawn after the rooms. */
  uploadBoards: (boards: readonly Boards[]) => void;
  /** Replaces the boards in the player's own hands, drawn after those. */
  uploadHeld: (boards: readonly Boards[]) => void;
  /** Whether anybody walks among the rooms. */
  isWalked: () => boolean;
  /** Draws all of it, seen through `group`. */
  draw: (pass: GPURenderPassEncoder, group: GPUBindGroup) => void;
};

<<<<<<< HEAD
/** A board on the GPU, and the texture its id is painted on. */
type Board = Drawn & WithId & Grouped;

/** An empty stage on `device`, which disposes of `textures` with itself. */
=======
/** An empty stage on `device`, its boards' and badges' textures each in a store `texturing` makes. */
>>>>>>> origin/claude/cube-keeping-8EhGS
export function createStage(
  device: GPUDevice,
  programOf: Programs['of'],
  texturing: Texturing,
): Stage {
  const drawn = (scenery: Scenery, kind: 'faces' | 'walkers'): Drawn | null =>
    drawnOf(device, scenery, (n) => programOf(n)[kind]);

  let rooms: Drawn | null = null;
  let moving: Drawn | null = null;
  let walkers: Drawn | null = null;
<<<<<<< HEAD
  let boards: Board[] = [];
  let held: Board[] = [];

  /** `next` in the place of `last`, whose textures go unless something drawn shows them yet. */
  const replaced = (
    last: readonly Board[],
    next: readonly Boards[],
    besides: readonly Board[],
  ): Board[] => {
    const made = next.flatMap((board): Board[] => {
      const hung = drawn(board.scenery, 'boards');
      const { id } = board;
      return hung === null
        ? []
        : [{ ...hung, id, group: textures.groupOf(board) }];
    });
    for (const { buffer } of last) buffer.destroy();
    textures.keepOnly(new Set([...made, ...besides].map(({ id }) => id)));
    return made;
  };
=======
  const hung = (kind: 'boards' | 'badges'): BoardsDrawn =>
    createBoardsDrawn(device, texturing(), (n) => programOf(n)[kind]);
  const boards = hung('boards');
  const badges = hung('badges');
>>>>>>> origin/claude/cube-keeping-8EhGS

  return {
    upload: (scenery) => {
      const next = drawn(scenery, 'faces');
      rooms?.buffer.destroy();
      rooms = next;
    },
    uploadMoving: (scenery, people, worn) => {
      const next = drawn(scenery, 'faces');
      moving?.buffer.destroy();
      moving = next;
      walkers?.buffer.destroy();
      walkers = drawn(people, 'walkers');
      badges.upload(worn);
    },
<<<<<<< HEAD
    uploadBoards: (next) => {
      boards = replaced(boards, next, held);
    },
    uploadHeld: (next) => {
      held = replaced(held, next, boards);
    },
=======
    uploadBoards: boards.upload,
>>>>>>> origin/claude/cube-keeping-8EhGS
    isWalked: () => walkers !== null,
    draw: (pass, group) => {
      pass.setBindGroup(0, group);
      if (rooms !== null) drawRuns(pass, rooms);
      if (moving !== null) drawRuns(pass, moving);
<<<<<<< HEAD
      for (const board of [...boards, ...held]) {
        pass.setBindGroup(1, board.group);
        drawRuns(pass, board);
      }
=======
      boards.draw(pass);
>>>>>>> origin/claude/cube-keeping-8EhGS
      if (walkers !== null) drawRuns(pass, walkers);
      badges.draw(pass);
    },
    dispose: () => {
      rooms?.buffer.destroy();
      moving?.buffer.destroy();
      walkers?.buffer.destroy();
<<<<<<< HEAD
      for (const { buffer } of [...boards, ...held]) buffer.destroy();
      textures.dispose();
=======
      boards.dispose();
      badges.dispose();
>>>>>>> origin/claude/cube-keeping-8EhGS
    },
  };
}
