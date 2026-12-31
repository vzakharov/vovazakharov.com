import type { Ranged } from '@/kernel/shared/typings';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';
import { themeOf } from '@/cube/entities/theme';
import {
  type InRoom,
  type Setting,
  type Vec3,
  WALL_HALF,
} from '@/cube/entities/world';
import {
  beforeSlants,
  CELLS,
  cleared,
  equipped,
  type Floor,
  offPillars,
  SLANT_LONG,
} from '@/cube/features/decor';

import {
  ACROSS_CORNERS,
  ALONG_SIDES,
  type Face,
  heightOver,
  isWall,
  placeUnder,
  type Plane,
  PLANES,
  pointOn,
  WALL_FACES,
} from './faces';

/** How far off a face it reaches, standing on that, in room sides. */
const TALL = 0.2;

/** How many rows of cells a face has: a wall's stop short of the floor by less than one. */
export const rowsOf = (face: Face): number =>
  isWall(face) ? Math.floor(CEILING_HEIGHT * CELLS) : CELLS;

/** The faces of a room, each as it is to be got about on. */
export type Bared = {
  /** Null for a wall the room does not have. */
  on: (face: Face) => Floor | null;
  /** Whether a place of a face is there: before the slanted wall, and on no half of a wall that is gone. */
  has: (face: Face, at: InRoom) => boolean;
  /** The walls the room has, whole or by half. */
  walls: readonly Face[];
};

/** The walls by the side each is along, and by the corner each is across. */
const ALONG: readonly Face[] = ALONG_SIDES;
const ACROSS: readonly Face[] = ACROSS_CORNERS;

/** From where to where along a wall it stands, null where it does not. */
function standing(
  wall: Face,
  { halves: [lefts, rights], cuts }: Setting,
): Ranged | null {
  if (cuts[ACROSS.indexOf(wall)] === true) return { from: 0, to: SLANT_LONG };
  const side = ALONG.indexOf(wall);
  const [left, right] = [lefts[side] === true, rights[side] === true];
  return left || right ? { from: left ? 0 : 0.5, to: right ? 1 : 0.5 } : null;
}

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

function bare(face: Face, setting: Setting, along: Ranged | null): Floor {
  const plane = PLANES[face];
  const { quads } = equipped(setting, themeOf(setting.room.n));
  const solids = quads.map(({ corners }) =>
    corners.map((corner) => seenFrom(plane, corner)),
  );
  return cleared({
    solids:
      setting.doors[ALONG.indexOf(face)] === true
        ? [...solids, doorwayIn(plane)]
        : solids,
    tall: TALL,
    rowsDown: rowsOf(face),
    within: (at: InRoom) => {
      if (along === null) return offPillars(at);
      // A wall is left by the floor or the ceiling alone, so its ends bar the way.
      const inside = Math.min(at.u - along.from, along.to - at.u);
      return offPillars({ u: Math.max(0, inside), v: 0 });
    },
  });
}

const known = new WeakMap<Setting, Bared>();

/** What there is to walk on in a room, furnished as it is, each face of it worked out once it is asked for. */
export function baredIn(setting: Setting): Bared {
  const found = known.get(setting);
  if (found !== undefined) return found;
  const walls = new Map<Face, Ranged>();
  for (const wall of WALL_FACES) {
    const along = standing(wall, setting);
    if (along !== null) walls.set(wall, along);
  }
  const faces = new Map<Face, Floor>();
  const bared: Bared = {
    walls: [...walls.keys()],
    on: (face) => {
      const told = faces.get(face);
      if (told !== undefined) return told;
      const along = walls.get(face) ?? null;
      if (isWall(face) && along === null) return null;
      const floor = bare(face, setting, along);
      faces.set(face, floor);
      return floor;
    },
    has: (face, at) => {
      const { u, v } = at;
      if (isWall(face)) {
        const along = walls.get(face);
        return (
          along !== undefined &&
          Math.min(u - along.from, along.to - u, v, CEILING_HEIGHT - v) >= 0
        );
      }
      const [east, , south] = pointOn(PLANES[face], at);
      return (
        Math.min(u, v, 1 - u, 1 - v) >= 0 &&
        // By an edge, the middle of a cell may be a little way into the wall.
        beforeSlants({ u: east, v: south }, setting.cuts) >= -WALL_HALF
      );
    },
  };
  known.set(setting, bared);
  return bared;
}
