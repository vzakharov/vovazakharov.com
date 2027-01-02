import type { InRoomOf, Pose, Quad } from '@/cube/entities/world';
import type { Badge } from '@/cube/features/happenings';
import type { DrawingOf, WithHung } from '@/cube/features/paper';
import type { Inked } from '@/cube/features/talk';

import type { Heard } from '../../cast';
import type { Lamplit } from '../../lens';
import { floorsIn, type Scenery } from '../../mesh';
import type { Stage } from '../../painter';
import { openSheets } from '../../pinned';
import type { Mesh, Meshed } from './cube-mesh';
import { type Bearing, goingOn, type Moment } from './going-on';

/** A mesh uploaded to a stage, and the floors whose shaders are prepared for it. */
export type Played = Meshed & { lenses: ReadonlySet<number> };

/** One instant of the rooms, the one its viewer is in, and what is in them for it besides their own goings-on. */
type Instant = Bearing &
  Moment &
  Partial<InRoomOf> & {
    among: readonly Quad[];
    walkers: readonly Quad[];
    badges: readonly Badge[];
    ink: readonly Inked[];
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
 * those `drawingOf` gives, and answers with its sounds and its lamps. A drawing
 * that is up is taken out of `awaited`, the player's own that no wall has shown
 * yet.
 */
export function performedOn(
  stage: Stage,
  drawingOf: DrawingOf,
  awaited?: WithHung['hung'],
) {
  /** What hangs there that is not the mesh's for good, by its key, and the mesh it is of. */
  let hung: { mesh: Mesh; key: string } | null = null;
  /** Whether it holds moving quads, to drop once an instant has none. */
  let isMoving = false;
  const sheets = openSheets();
  return (
    { mesh, lenses }: Played,
    {
      clock,
      epochMs,
      room: eyeRoom,
      among,
      walkers,
      badges,
      ink,
      ...bearing
    }: Instant,
  ): Lamplit & { heard: Heard[] } => {
    const { cords, ...plaques } = mesh.plaques(epochMs);
    const { world } = bearing;
    const { lamps, shownIn, ...pinned } = mesh.pinned(
      { world, epochMs, drawingOf },
      sheets,
    );
    for (const room of shownIn) awaited?.delete(room);
    const unlaid = eyeRoom && mesh.unlaid(eyeRoom, epochMs);
    const key = [plaques, pinned, unlaid].map((one) => one?.key).join('#');
    if (hung?.mesh !== mesh || hung.key !== key) {
      stage.uploadBoards([
        ...mesh.boards,
        ...plaques.boards,
        ...pinned.boards,
        ...(unlaid?.boards ?? []),
      ]);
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
        mesh.inked(ink),
      );
      isMoving = moves;
    }
    return { heard, lamps };
  };
}

export type Performed = ReturnType<typeof performedOn>;
