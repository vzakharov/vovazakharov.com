import type { Vec3 } from '@/gpu/shared/view';

import { SLAB_THICK } from '@/cube/shared/lib/room-shape';

import { face, type InRoom, type Quad, type Room } from '../../room';
import { holeMiddle, type Quarter, QUARTERS, under } from '../../wall';
import { type Footprint, slabHeight } from './frame';

/** A hole's side, in its room's side; it sits in the middle of its quarter. */
export const HOLE_SIDE = 0.08;

/** A square gap in a footprint: its middle and its side, in the footprint's sides. */
type Gap = InRoom & { gapSide: number };

/** The gap a hole in `quarter` leaves in its room's floor. */
const holeGap = (quarter: Quarter): Gap => ({
  ...holeMiddle(quarter),
  gapSide: HOLE_SIDE,
});

/** That hole as the room under it sees it: the middle of its ceiling. */
const HATCH_GAP: Gap = { u: 0.5, v: 0.5, gapSide: 2 * HOLE_SIDE };

type Rect = [east: number, south: number, width: number, depth: number];

/** The rects `area` covers once `gap` is cut from it. */
function cut(
  { east, south, roomSide: side }: Footprint,
  gap: Gap | null,
): Rect[] {
  if (gap === null) return [[east, south, side, side]];
  const half = (side * gap.gapSide) / 2;
  const west = east + side * gap.u - half;
  const north = south + side * gap.v - half;
  const hole = 2 * half;
  return [
    [east, south, west - east, side],
    [west + hole, south, east + side - west - hole, side],
    [west, south, hole, north - south],
    [west, north + hole, hole, south + side - north - hole],
  ];
}

/**
 * `room`'s floor or its ceiling over `area` at height `y` of the eye's frame,
 * `gap` cut from it.
 */
export function level(
  area: Footprint,
  y: number,
  gap: Gap | null,
  room: Room,
  surface: 'floor' | 'owned' | 'ceiling',
): Quad[] {
  return cut(area, gap).map(([east, south, width, depth]) => {
    const corner: Vec3 = [east, y, south];
    const across: Vec3 = [width, 0, 0];
    const along: Vec3 = [0, 0, depth];
    return surface === 'ceiling'
      ? face(corner, across, along, room, surface)
      : face(corner, along, across, room, surface);
  });
}

/** The four faces of the shaft a hole cuts through `room`'s slab, `deep` down from `y`. */
function shaft(
  { east, south, roomSide: side }: Footprint,
  { u, v, gapSide }: Gap,
  y: number,
  deep: number,
  room: Room,
): Quad[] {
  const wide = side * gapSide;
  const west = east + side * u - wide / 2;
  const north = south + side * v - wide / 2;
  const down: Vec3 = [0, -deep, 0];
  const runEast: Vec3 = [wide, 0, 0];
  const runSouth: Vec3 = [0, 0, wide];
  return [
    // Each faces into the shaft: `runSouth × down` points east, `down ×
    // runEast` south.
    face([west, y, north], runSouth, down, room, 'trim'),
    face([west + wide, y, north], down, runSouth, room, 'trim'),
    face([west, y, north], down, runEast, room, 'trim'),
    face([west, y, north + wide], runEast, down, room, 'trim'),
  ];
}

/**
 * `room`'s slab over `area`, at its height in the eye's frame: its top is the
 * room's floor, `owned` where the viewer bought it, and its underside,
 * `SLAB_THICK` of their sides lower, the ceilings of the four rooms beneath,
 * the hole coming out in the middle of one of them down a shaft. The
 * underside is drawn only where the eye can get under it: over its floor, or
 * through a hole in it — so the floor below is asked about only once a hole
 * shows it.
 */
export function slab(
  eye: Room,
  room: Room,
  area: Footprint,
  quarter: Quarter | null,
  owned: boolean,
): Quad[] {
  const y = slabHeight(eye.n, room.n);
  const half = area.roomSide / 2;
  const deep = SLAB_THICK * half;
  const gap = quarter === null ? null : holeGap(quarter);
  const underneath = room.n < eye.n || (room.n === eye.n && gap !== null);
  return [
    ...level(area, y, gap, room, owned ? 'owned' : 'floor'),
    ...(gap === null ? [] : shaft(area, gap, y, deep, room)),
    ...(underneath ? QUARTERS : []).flatMap((q) =>
      level(
        {
          east: area.east + q.qx * half,
          south: area.south + q.qy * half,
          roomSide: half,
        },
        y - deep,
        q.qx === quarter?.qx && q.qy === quarter.qy ? HATCH_GAP : null,
        under(room, q),
        'ceiling',
      ),
    ),
  ];
}
