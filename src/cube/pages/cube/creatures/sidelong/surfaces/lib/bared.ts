import { pick } from '@/kernel/shared/lib/collections';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';
import { themeOf } from '@/cube/entities/theme';
import type { InRoom, Setting, Vec3 } from '@/cube/entities/world';
import { equipped } from '@/cube/features/decor';

import { CELLS, cleared, type Floor, offPillars } from '../../../roam';
import {
  type Face,
  heightOver,
  isWall,
  nthWall,
  placeUnder,
  type Plane,
  PLANES,
} from './faces';

/** How far off a face it reaches, standing on that, in room sides. */
const TALL = 0.2;

/** How many rows of cells a face has: a wall's stop short of the floor by less than one. */
export const rowsOf = (face: Face): number =>
  isWall(face) ? Math.floor(CEILING_HEIGHT * CELLS) : CELLS;

/** The faces of a room, each as it is to be got about on; null for a side that is open. */
export type Bared = {
  on: (face: Face) => Floor | null;
  /** Which of its sides are closed, in the order of `WALLS`. */
  closed: Setting['closed'];
};

/** A point of the room as a plane has it: over it, off it, down it. */
function seenFrom(plane: Plane, point: Vec3): Vec3 {
  const { u, v } = placeUnder(plane, point);
  return [u, heightOver(plane, point), v];
}

/** The way through the door in the wall that is `plane`, as something that stands on it. */
function doorwayIn(plane: Plane): Vec3[] {
  const { from, to, height } = DOORWAY_CUT;
  const runsSouth = plane.out[0] !== 0;
  return (
    [
      [from, 0],
      [to, 0],
      [to, height],
      [from, height],
    ] as const
  ).map(([along, up]) => {
    const { u, v } = placeUnder(
      plane,
      runsSouth ? [0, up, along] : [along, up, 0],
    );
    return [u, TALL / 2, v];
  });
}

function bare(face: Face, setting: Setting): Floor | null {
  const plane = PLANES[face];
  const side = nthWall(face);
  if (side !== -1 && setting.closed[side] !== true) return null;
  const { quads } = equipped(setting, themeOf(setting.room.n));
  const solids = quads.map(({ corners }) =>
    corners.map((corner) => seenFrom(plane, corner)),
  );
  return cleared({
    solids:
      setting.doors[side] === true ? [...solids, doorwayIn(plane)] : solids,
    tall: TALL,
    rowsDown: rowsOf(face),
    // A wall is not gone over from but by the floor and the ceiling.
    within: ({ u, v }: InRoom) => offPillars({ u, v: isWall(face) ? 0 : v }),
  });
}

const known = new WeakMap<Setting, Bared>();

/** What there is to walk on in a room, furnished as it is, each face of it worked out once it is asked for. */
export function baredIn(setting: Setting): Bared {
  const found = known.get(setting);
  if (found !== undefined) return found;
  const faces = new Map<Face, Floor | null>();
  const bared: Bared = {
    ...pick(setting, 'closed'),
    on: (face) => {
      const told = faces.get(face);
      if (told !== undefined) return told;
      const floor = bare(face, setting);
      faces.set(face, floor);
      return floor;
    },
  };
  known.set(setting, bared);
  return bared;
}
