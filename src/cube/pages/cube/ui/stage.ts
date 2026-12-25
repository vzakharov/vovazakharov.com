/// <reference types="@webgpu/types" />

import type { Scenery } from '../lib/mesh';
import type { Boards, Texturing } from './board-textures';
import { type BoardsDrawn, createBoardsDrawn } from './boards-drawn';
import { type Drawn, drawnOf, drawRuns } from './drawn';
import type { Drawable, Glasses, WithGlasses } from './glasses';
import type { Programs } from './programs';

/**
 * The rooms of one place on the GPU: what they are made of, what moves in them
 * and their boards. Every floor uploaded must be prepared.
 */
<<<<<<< HEAD
export type Stage = Drawable &
  WithGlasses & {
    /** Replaces the rooms drawn. */
    upload: (scenery: Scenery) => void;
    /** Replaces what moves among the rooms, drawn with them. */
    uploadMoving: (scenery: Scenery, walkers: Scenery) => void;
    /** Replaces the boards, drawn after the rooms. */
    uploadBoards: (boards: readonly Boards[]) => void;
    /** Whether anybody walks among the rooms. */
    isWalked: () => boolean;
  };

/** An empty stage on `device`, which disposes of `textures` and `glasses` with itself. */
export function createStage(
  device: GPUDevice,
  programOf: Programs['of'],
  textures: BoardTextures,
  glasses: Glasses,
=======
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
  /** Whether anybody walks among the rooms. */
  isWalked: () => boolean;
  /** Draws all of it, seen through `group`. */
  draw: (pass: GPURenderPassEncoder, group: GPUBindGroup) => void;
};

/** An empty stage on `device`, its boards' and badges' textures each in a store `texturing` makes. */
export function createStage(
  device: GPUDevice,
  programOf: Programs['of'],
  texturing: Texturing,
>>>>>>> origin/main
): Stage {
  const drawn = (scenery: Scenery, kind: 'faces' | 'walkers'): Drawn | null =>
    drawnOf(device, scenery, (n) => programOf(n)[kind]);

  let rooms: Drawn | null = null;
  let moving: Drawn | null = null;
  let walkers: Drawn | null = null;
  const hung = (kind: 'boards' | 'badges'): BoardsDrawn =>
    createBoardsDrawn(device, texturing(), (n) => programOf(n)[kind]);
  const boards = hung('boards');
  const badges = hung('badges');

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
=======
    uploadBoards: boards.upload,
>>>>>>> origin/main
    isWalked: () => walkers !== null,
    draw: (pass, group) => {
      pass.setBindGroup(0, group);
      if (rooms !== null) drawRuns(pass, rooms);
      if (moving !== null) drawRuns(pass, moving);
<<<<<<< HEAD
      for (const board of boards) {
        pass.setBindGroup(1, board.group);
        drawRuns(pass, board);
      }
      glasses.draw(pass, group);
=======
      boards.draw(pass);
>>>>>>> origin/main
      if (walkers !== null) drawRuns(pass, walkers);
      badges.draw(pass);
    },
    dispose: () => {
      rooms?.buffer.destroy();
      moving?.buffer.destroy();
      walkers?.buffer.destroy();
<<<<<<< HEAD
      for (const { buffer } of boards) buffer.destroy();
      textures.dispose();
      glasses.dispose();
=======
      boards.dispose();
      badges.dispose();
>>>>>>> origin/main
    },
  };
}
