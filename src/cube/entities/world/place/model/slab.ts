import { pick } from '@/kernel/shared/lib/collections';

import type { Vec3 } from '@/gpu/shared/view';

import { SLAB_THICK } from '@/cube/shared/lib/room-shape';

import {
  BED,
  type Convex,
  type Footing,
  heightAt,
  isPlain,
} from '../../footing';
import { face, type InRoom, type Quad, type Room, UP } from '../../room';
import { type Footprint, inPlace, slabHeight } from '../../setting';
import { ground } from '../../trackside';
import {
  type Corner,
  CORNER_AT,
  CORNERS,
  cutOn,
  holeMiddle,
  type Quarter,
  quarterAt,
  QUARTERS,
  slantLine,
  type Slants,
  under,
} from '../../wall';

/** A hole's side, in its room's side; it sits in the middle of its quarter. */
export const HOLE_SIDE = 0.08;

/** A square gap in a footprint: its middle and its side, in the footprint's sides. */
type Gap = InRoom & { gapSide: number };

/** The gap a hole in `quarter` leaves in its room's floor. */
const holeGap = (quarter: Quarter): Gap => ({
  ...holeMiddle(quarter),
  gapSide: HOLE_SIDE,
});

/** What of its room's floor a gap is. */
const gapShape = ({ u, v, gapSide }: Gap): Convex => {
  const half = gapSide / 2;
  return [
    { u: u - half, v: v - half },
    { u: u + half, v: v - half },
    { u: u + half, v: v + half },
    { u: u - half, v: v + half },
  ];
};

/** That hole as the room under it sees it: the middle of its ceiling. */
const HATCH_GAP: Gap = { u: 0.5, v: 0.5, gapSide: 2 * HOLE_SIDE };

/** What a level is made of. */
type Level = 'floor' | 'owned' | 'ceiling';

const DOWN: Vec3 = [0, -1, 0];

type Rect = [east: number, south: number, width: number, depth: number];

/** The rects `area` covers once what of `gap` is over it is cut from it. */
function without(
  { east, south, roomSide: side }: Footprint,
  gap: Gap | null,
): Rect[] {
  if (gap === null) return [[east, south, side, side]];
  const half = (side * gap.gapSide) / 2;
  const kept = (from: number, at: number): number =>
    Math.min(Math.max(at, from), from + side);
  const west = kept(east, east + side * gap.u - half);
  const north = kept(south, south + side * gap.v - half);
  const width = kept(east, east + side * gap.u + half) - west;
  const depth = kept(south, south + side * gap.v + half) - north;
  const rects: Rect[] = [
    [east, south, west - east, side],
    [west + width, south, east + side - west - width, side],
    [west, south, width, north - south],
    [west, north + depth, width, south + side - north - depth],
  ];
  return rects.filter((rect) => rect[2] > 0 && rect[3] > 0);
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
  surface: Level,
): Quad[] {
  return without(area, gap).map(([east, south, width, depth]) => {
    const corner: Vec3 = [east, y, south];
    const across: Vec3 = [width, 0, 0];
    const along: Vec3 = [0, 0, depth];
    return surface === 'ceiling'
      ? face(corner, across, along, room, surface)
      : face(corner, along, across, room, surface);
  });
}

const quarterOf = (
  { east, south, roomSide }: Footprint,
  { qx, qy }: Quarter,
): Footprint => ({
  east: east + (qx * roomSide) / 2,
  south: south + (qy * roomSide) / 2,
  roomSide: roomSide / 2,
});

/** The four points of a level, clockwise seen from above, in its room's frame. */
type Patch = readonly [InRoom, InRoom, InRoom, InRoom];

const CENTRE: InRoom = { u: 0.5, v: 0.5 };

const between = (a: InRoom, b: InRoom, share: number): InRoom => ({
  u: a.u + (b.u - a.u) * share,
  v: a.v + (b.v - a.v) * share,
});

/**
 * The level of a room at a `corner` a slanted wall runs across: what is on the
 * room's side of it, `clear` of the room's middle, and what is past it.
 */
function cutPatches(
  corner: Corner,
  clear: number,
): { body: Patch[]; past: Patch } {
  const at = CORNER_AT[corner];
  const [from, to] = slantLine(corner);
  const aslant = between(from, to, 0.5);
  const inner = between(CENTRE, at, 2 * clear);
  return {
    body: [
      [between(CENTRE, from, 2 * clear), from, aslant, inner],
      [inner, aslant, to, between(CENTRE, to, 2 * clear)],
    ],
    past: [from, at, to, to],
  };
}

/**
 * `level` over the whole square of `room`, as the slanted walls of its floor
 * divide it: the corner past one is the floor or the ceiling of the room it
 * went to, drawn as `surfaceOf` that room says and `pastUp` from `y`, in the
 * sides of `room`, and no one's where it is walled in. `gap` is one hole's,
 * never in a corner cut away.
 */
function dividedLevel(
  area: Footprint,
  y: number,
  gap: Gap | null,
  room: Room,
  slants: Slants,
  surfaceOf: (room: Room) => Level,
  pastUp: number,
): Quad[] {
  const cuts = slants.cutsOf(room);
  const surface = surfaceOf(room);
  if (cuts.length === 0) return level(area, y, gap, room, surface);
  const patch = (points: Patch, up: number, on: Level) => {
    const place = ({ u, v }: InRoom): Vec3 => [
      area.east + u * area.roomSide,
      y + up * area.roomSide,
      area.south + v * area.roomSide,
    ];
    const [a, b, c, d] = [
      place(points[0]),
      place(points[1]),
      place(points[2]),
      place(points[3]),
    ];
    return on === 'ceiling'
      ? { corners: [a, b, c, d] as const, normal: DOWN, surface: on }
      : { corners: [d, c, b, a] as const, normal: UP, surface: on };
  };
  return CORNERS.flatMap((corner): Quad[] => {
    const quarter = quarterAt(corner);
    const cut = cutOn(cuts, corner);
    if (cut === undefined) {
      const inQuarter = gap && {
        u: 2 * gap.u - quarter.qx,
        v: 2 * gap.v - quarter.qy,
        gapSide: 2 * gap.gapSide,
      };
      return level(quarterOf(area, quarter), y, inQuarter, room, surface);
    }
    const { body, past } = cutPatches(
      corner,
      gap === HATCH_GAP ? HATCH_GAP.gapSide / 2 : 0,
    );
    const { beyond } = cut;
    return [
      ...body.map((points) => ({ ...patch(points, 0, surface), room })),
      ...(beyond === null
        ? []
        : [{ ...patch(past, pastUp, surfaceOf(beyond)), room: beyond }]),
    ];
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
 * room's floor, `owned` where the room `isBought`, and its underside,
 * `SLAB_THICK` of their sides lower, the ceilings of the four rooms beneath,
 * the hole coming out in the middle of one of them down a shaft. The
 * underside is drawn only where the eye can get under it: over its floor, or
 * through a hole in it — so the floor below is asked about only once a hole
 * shows it. Both sides are divided as the slanted walls of their floors are,
 * what the room's `footing` has as `given` down on the bed; the top of a room
 * that is not `isPlain` is as its `footing` has it.
 */
export function slab(
  eye: Room,
  room: Room,
  area: Footprint,
  quarter: Quarter | null,
  isBought: (room: Room) => boolean,
  slants: Slants,
  footing: Footing,
): Quad[] {
  const y = slabHeight(eye.n, room.n);
  const deep = (SLAB_THICK * area.roomSide) / 2;
  const gap = quarter === null ? null : holeGap(quarter);
  const underneath = room.n < eye.n || (room.n === eye.n && gap !== null);
  return [
    ...(isPlain(footing)
      ? dividedLevel(
          area,
          y,
          gap,
          room,
          slants,
          (one) => (isBought(one) ? 'owned' : 'floor'),
          footing.given.length === 0 ? 0 : BED,
        )
      : inPlace(ground(footing, gap && gapShape(gap), room), {
          origin: [area.east, y, area.south],
          ...pick(area, 'roomSide'),
        })),
    ...(gap === null
      ? []
      : shaft(
          area,
          gap,
          y + heightAt(footing, gap) * area.roomSide,
          deep,
          room,
        )),
    ...(underneath ? QUARTERS : []).flatMap((q) =>
      dividedLevel(
        quarterOf(area, q),
        y - deep,
        q.qx === quarter?.qx && q.qy === quarter.qy ? HATCH_GAP : null,
        under(room, q),
        slants,
        () => 'ceiling',
        0,
      ),
    ),
  ];
}
