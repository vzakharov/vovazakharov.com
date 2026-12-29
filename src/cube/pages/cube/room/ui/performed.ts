import type { Pose, Quad } from '@/cube/entities/world';
import type { Badge } from '@/cube/features/happenings';

import { floorsIn, type Scenery } from '../../mesh';
import type { Stage } from '../../painter';
import type { DrawingOf } from '../../paper';
import type { Mesh, Meshed } from './cube-mesh';
<<<<<<< HEAD:src/cube/pages/cube/ui/performed.ts
import { type Bearing, goingOn, type Heard, type Moment } from './going-on';
import type { Stage } from './stage';
import { openSheets } from './twitching-sheets';
=======
import { type Bearing, goingOn, type Heard } from './going-on';
>>>>>>> origin/main:src/cube/pages/cube/room/ui/performed.ts

/** A mesh uploaded to a stage, and the floors whose shaders are prepared for it. */
export type Played = Meshed & { lenses: ReadonlySet<number> };

/** One instant of the rooms, and what is in them for it besides their own goings-on. */
type Instant = Bearing &
  Moment & {
    among: readonly Quad[];
    walkers: readonly Quad[];
    badges: readonly Badge[];
  };

/** The floors whose shaders `mesh`, its `scenery` packed and seen from `pose`, takes. */
export const floorsFor = (
  { boards }: Mesh,
  scenery: Scenery,
  { n }: Pose,
): number[] => [
  ...floorsIn([scenery, ...boards.map((board) => board.scenery)]),
  n,
];

/**
 * Keeps on `stage` what changes by itself in the rooms uploaded to it: each
 * call puts there one instant's movers and boards, the drawings pinned up being
 * those `drawingOf` gives, and answers with its sounds.
 */
export function performedOn(stage: Stage, drawingOf: DrawingOf) {
  /** The plaques and drawings hung there, by their key, and the mesh they are of. */
  let hung: { mesh: Mesh; key: string } | null = null;
  /** Whether it holds moving quads, to drop once an instant has none. */
  let isMoving = false;
  const sheets = openSheets();
  return (
    { mesh, lenses }: Played,
    { clock, epochMs, among, walkers, badges, ...bearing }: Instant,
  ): Heard[] => {
    const { cords, ...plaques } = mesh.plaques(epochMs);
    const { world } = bearing;
    const pinned = mesh.pinned({ world, epochMs, drawingOf }, sheets);
    const key = `${plaques.key}#${pinned.key}`;
    if (hung?.mesh !== mesh || hung.key !== key) {
      stage.uploadBoards([...mesh.boards, ...plaques.boards, ...pinned.boards]);
      hung = { mesh, key };
    }
    const { quads, heard } = goingOn(mesh, { clock, epochMs }, bearing);
    const shown = [...among, ...quads, ...cords].filter(({ room }) =>
      lenses.has(room.n),
    );
    const moves = shown.length + walkers.length > 0;
    if (moves || isMoving) {
      stage.uploadMoving(
        mesh.stood(shown),
        mesh.stood(walkers),
        mesh.badges(badges),
      );
      isMoving = moves;
    }
    return heard;
  };
}

export type Performed = ReturnType<typeof performedOn>;
