/// <reference types="@webgpu/types" />

import type { Boards, Ink, Scenery, Texturing } from '../../../mesh';
import type { TrainSeen } from '../../../trains';
import type { Glasses, WithGlasses } from '../../glasses';
import type { InkDrawn } from '../../ink';
import {
  type BoardsDrawn,
  createBoardsDrawn,
  type Drawable,
  type Drawn,
  drawnOf,
  drawRuns,
  type Programs,
} from '../../programs';
import type { TrainsDrawn } from '../../trains';

/**
 * The rooms of one place on the GPU: what they are made of, what moves in them
 * and their boards. Every floor uploaded must be prepared.
 */
export type Stage = Drawable &
  WithGlasses & {
    /** Replaces the rooms drawn. */
    upload: (scenery: Scenery) => void;
    /** Replaces what moves among the rooms, drawn with them, the badges on who walks there, and the ink of what they say. */
    uploadMoving: (
      scenery: Scenery,
      walkers: Scenery,
      badges: readonly Boards[],
      ink: Ink,
    ) => void;
    /** Replaces the boards, drawn after the rooms. */
    uploadBoards: (boards: readonly Boards[]) => void;
    /** Replaces the boards in the player's own hands, drawn after those. */
    uploadHeld: (boards: readonly Boards[]) => void;
    /** Replaces the trains. */
    uploadTrains: (trains: readonly TrainSeen[]) => void;
    /** Whether anybody walks among the rooms. */
    isWalked: () => boolean;
  };

/**
 * An empty stage on `device`, the textures of its boards, of those in the
 * player's hands and of its badges each in a store `texturing` makes; it
 * disposes of `glasses`, `ink` and `trains` with itself.
 */
export function createStage(
  device: GPUDevice,
  programOf: Programs['of'],
  texturing: Texturing,
  glasses: Glasses,
  ink: InkDrawn,
  trains: TrainsDrawn,
): Stage {
  const drawn = (scenery: Scenery, kind: 'faces' | 'walkers'): Drawn | null =>
    drawnOf(device, scenery, (worn) => programOf(worn)[kind]);

  let rooms: Drawn | null = null;
  let moving: Drawn | null = null;
  let walkers: Drawn | null = null;
  const hung = (kind: 'boards' | 'badges'): BoardsDrawn =>
    createBoardsDrawn(device, texturing(), (worn) => programOf(worn)[kind]);
  const boards = hung('boards');
  const held = hung('boards');
  const badges = hung('badges');

  return {
    upload: (scenery) => {
      const next = drawn(scenery, 'faces');
      rooms?.buffer.destroy();
      rooms = next;
    },
    uploadMoving: (scenery, people, worn, said) => {
      const next = drawn(scenery, 'faces');
      moving?.buffer.destroy();
      moving = next;
      walkers?.buffer.destroy();
      walkers = drawn(people, 'walkers');
      badges.upload(worn);
      ink.upload(said);
    },
    uploadBoards: boards.upload,
    uploadHeld: held.upload,
    uploadTrains: trains.upload,
    glasses,
    isWalked: () => walkers !== null,
    draw: (pass, group) => {
      pass.setBindGroup(0, group);
      if (rooms !== null) drawRuns(pass, rooms);
      if (moving !== null) drawRuns(pass, moving);
      trains.draw(pass, group);
      boards.draw(pass);
      glasses.draw(pass, group);
      held.draw(pass);
      if (walkers !== null) drawRuns(pass, walkers);
      badges.draw(pass);
      ink.draw(pass, group);
      trains.drawPanes(pass, group);
    },
    dispose: () => {
      rooms?.buffer.destroy();
      moving?.buffer.destroy();
      walkers?.buffer.destroy();
      boards.dispose();
      held.dispose();
      badges.dispose();
      glasses.dispose();
      ink.dispose();
      trains.dispose();
    },
  };
}
