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
  };

/**
 * An empty stage on `device`, its boards' and badges' textures each in a store
 * `texturing` makes; it disposes of `glasses` with itself.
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
  /** Replaces the boards in the player's own hands, drawn after those. */
  uploadHeld: (boards: readonly Boards[]) => void;
  /** Whether anybody walks among the rooms. */
  isWalked: () => boolean;
  /** Draws all of it, seen through `group`. */
  draw: (pass: GPURenderPassEncoder, group: GPUBindGroup) => void;
};

/**
 * An empty stage on `device`, the textures of its boards, of those in the
 * player's hands and of its badges each in a store `texturing` makes.
>>>>>>> origin/main
 */
export function createStage(
  device: GPUDevice,
  programOf: Programs['of'],
  texturing: Texturing,
  glasses: Glasses,
): Stage {
  const drawn = (scenery: Scenery, kind: 'faces' | 'walkers'): Drawn | null =>
    drawnOf(device, scenery, (n) => programOf(n)[kind]);

  let rooms: Drawn | null = null;
  let moving: Drawn | null = null;
  let walkers: Drawn | null = null;
  const hung = (kind: 'boards' | 'badges'): BoardsDrawn =>
    createBoardsDrawn(device, texturing(), (n) => programOf(n)[kind]);
  const boards = hung('boards');
  const held = hung('boards');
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
    uploadBoards: boards.upload,
<<<<<<< HEAD
    glasses,
=======
    uploadHeld: held.upload,
>>>>>>> origin/main
    isWalked: () => walkers !== null,
    draw: (pass, group) => {
      pass.setBindGroup(0, group);
      if (rooms !== null) drawRuns(pass, rooms);
      if (moving !== null) drawRuns(pass, moving);
      boards.draw(pass);
<<<<<<< HEAD
      glasses.draw(pass, group);
=======
      held.draw(pass);
>>>>>>> origin/main
      if (walkers !== null) drawRuns(pass, walkers);
      badges.draw(pass);
    },
    dispose: () => {
      rooms?.buffer.destroy();
      moving?.buffer.destroy();
      walkers?.buffer.destroy();
      boards.dispose();
      held.dispose();
      badges.dispose();
      glasses.dispose();
    },
  };
}
