import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import { BODY_RADIUS } from '@/cube/shared/lib/body';
import { PIER_WIDE } from '@/cube/shared/structure';
import {
  type Ajar,
  type DoorWall,
  EXIT,
  groundAt,
  type InRoom,
  isSameWall,
  leafLine,
  type Pose,
  type Room,
  roomBeyond,
  type Segment,
  slantLine,
  type Slants,
  stepped,
  STEPS,
  STRAIGHT,
  underfootOf,
} from '@/cube/entities/world';

import { isInRoom, onWall, OPEN_ANGLE, type Ways } from './door';

/** Push-out passes per sub-step; a corner needs two, a wall end three. */
const PASSES = 4;

/** The radius of a body at `scale`. */
export const radiusAt = (scale: number): number => BODY_RADIUS * scale;

/** A length of a wall, from and to, in room sides from its north or west end. */
type Span = readonly [number, number];

/** What stands of a wall, by whether each of its halves does. */
const WHOLE: readonly Span[] = [[0, 1]];
const FIRST: readonly Span[] = [[0, 0.5]];
const SECOND: readonly Span[] = [[0.5, 1]];
const NONE: readonly Span[] = [];

/** What stands of a wall that is an arch: its piers. */
const PIERS: readonly Span[] = [
  [0, PIER_WIDE],
  [1 - PIER_WIDE, 1],
];

/** What stands of a wall a doorway is cut in: either side of the cut. */
const JAMBS: readonly Span[] = [
  [0, DOORWAY_CUT.from],
  [DOORWAY_CUT.to, 1],
];

const swingsAt = (pose: Pose, ajar: Ajar): boolean =>
  ajar.angle < OPEN_ANGLE && isInRoom(pose, roomBeyond(ajar));

/** The slanted walls of `room`, which is `east` and `south` rooms from the one whose frame they are in. */
const slantedIn = (
  slants: Slants,
  room: Room,
  [east, south]: readonly [number, number],
): Segment[] =>
  slants.cutsOf(room).map(({ corner }) => {
    const [from, to] = slantLine(corner);
    return {
      a: { u: from.u + east, v: from.v + south },
      b: { u: to.u + east, v: to.v + south },
    };
  });

/**
 * The closed walls a body in `pose`'s room can touch, as segments on the lines
 * `u = 0`, `u = 1`, `v = 0` and `v = 1` of that room's frame, the piers of
 * arches among them, and the slanted ones across its corners and those of the
 * rooms beside it. The closed walls' ends are the door jambs; floor 1's wall
 * stands either side of the doorway out of the cube, and so does the wall of
 * the door `walls` holds ajar, whose leaf stands where it has turned to. One
 * still turning into the body's own room goes past the body instead, which it
 * would pin to the wall.
 */
export function closedWalls(pose: Pose, walls: Ways): Segment[] {
  const { n, x, y } = pose;
  const { slants = STRAIGHT } = walls;
  const ajar = walls.ajar ?? null;
  const standing = (wall: DoorWall, isOpen: boolean): readonly Span[] => {
    if (isOpen) return walls.isArch?.(wall) === true ? PIERS : NONE;
    if (
      isSameWall(wall, EXIT.wall) ||
      (ajar !== null && isSameWall(wall, ajar))
    )
      return JAMBS;
    if (slants.stands(wall, 0)) return slants.stands(wall, 1) ? WHOLE : FIRST;
    return slants.stands(wall, 1) ? SECOND : NONE;
  };
  const segments: Segment[] = [
    ...(ajar === null || swingsAt(pose, ajar) ? [] : [leafOf(pose, ajar)]),
    ...slantedIn(slants, pose, [0, 0]),
    ...STEPS.flatMap((step) => slantedIn(slants, stepped(pose, step), step)),
  ];
  for (const d of [-1, 0, 1]) {
    const big = BigInt(d);
    for (const line of [0, 1]) {
      const edge = BigInt(line - 1);
      const east = { n, x: x + edge, y: y + big, isEast: true };
      const isEastOpen = walls.isOpenEast(n, east.x, east.y);
      for (const [from, to] of standing(east, isEastOpen)) {
        segments.push({
          a: { u: line, v: d + from },
          b: { u: line, v: d + to },
        });
      }
      const south = { n, x: x + big, y: y + edge, isEast: false };
      const isSouthOpen = walls.isOpenSouth(n, south.x, south.y);
      for (const [from, to] of standing(south, isSouthOpen)) {
        segments.push({
          a: { u: d + from, v: line },
          b: { u: d + to, v: line },
        });
      }
    }
  }
  return segments;
}

/** The leaf of `ajar` as a segment in the frame of `pose`'s room, hinge to edge. */
function leafOf(pose: Pose, ajar: Ajar): Segment {
  const { hinge, edge } = leafLine(ajar);
  return { a: onWall(pose, ajar, hinge, 0), b: onWall(pose, ajar, ...edge) };
}

/** The point of a segment nearest `p`. */
export function closestOn({ a, b }: Segment, p: InRoom): InRoom {
  const du = b.u - a.u;
  const dv = b.v - a.v;
  const t = ((p.u - a.u) * du + (p.v - a.v) * dv) / (du * du + dv * dv);
  const clamped = Math.min(1, Math.max(0, t));
  return { u: a.u + clamped * du, v: a.v + clamped * dv };
}

/** What a body keeps off, and how far off it. */
type Kept = { segments: readonly Segment[]; clearance: number };

/** `p` pushed straight out of every segment it overlaps, which slides it. */
function pushOut(p: InRoom, kept: readonly Kept[]): InRoom {
  const all = kept.flatMap(({ segments, clearance }) =>
    segments.map((segment) => ({ segment, clearance })),
  );
  let { u, v } = p;
  for (let pass = 0; pass < PASSES; pass += 1) {
    let moved = false;
    for (const { segment, clearance } of all) {
      const q = closestOn(segment, { u, v });
      const distance = Math.hypot(u - q.u, v - q.v);
      if (distance < clearance && distance > 0) {
        const scale = clearance / distance;
        u = q.u + (u - q.u) * scale;
        v = q.v + (v - q.v) * scale;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return { u, v };
}

/**
 * One coordinate re-based into `[0, 1)` and the room shift that took. `w - 1`
 * is exact on `[1, 2)`; `w + 1` for a `w` within half an ulp of 1 below zero
 * rounds to 1, so that `w` reads as 0 in its own room instead.
 */
function rebase(w: number): [number, bigint] {
  if (w >= 1) return [w - 1, 1n];
  if (w >= 0) return [w, 0n];
  const up = w + 1;
  return up < 1 ? [up, -1n] : [0, 0n];
}

/** How far under an edge a body's feet are for all its width to keep clear of it, in room sides. */
export const WHOLLY_UNDER = 0.1;

/**
 * `pose` moved by `(du, dv)` room sides, colliding as a body of its scale and
 * changing rooms. Each sub-step moves under half the radius, so a centre that
 * starts clear of a zero-thickness wall cannot reach its far side in one. The
 * edge of a platform is in the way of one whose feet are under it: `feet` is how
 * high they are off its floor, those of one on the ground where left out.
 */
export function walk<P extends Pose>(
  pose: P,
  du: number,
  dv: number,
  walls: Ways,
  feet?: number,
): P {
  const radius = radiusAt(pose.scale);
  const steps = Math.max(1, Math.ceil(Math.hypot(du, dv) / (radius / 2)));
  let { x, y, u, v } = pose;
  const inTheWay = (room: Pose) => {
    const { rails, ledges } = underfootOf(walls, room);
    return { ledges, solid: [...closedWalls(room, walls), ...rails] };
  };
  let { solid, ledges } = inTheWay(pose);
  for (let index = 0; index < steps; index += 1) {
    const to = { u: u + du / steps, v: v + dv / steps };
    const kept: Kept[] = [{ segments: solid, clearance: radius }];
    if (ledges.length > 0) {
      const under = -(feet ?? groundAt(walls, { ...pose, x, y, u, v }));
      const clearance = radius * Math.min(1, under / WHOLLY_UNDER);
      if (clearance > 0) kept.push({ segments: ledges, clearance });
    }
    ({ u, v } = pushOut(to, kept));
    const [nu, sx] = rebase(u);
    const [nv, sy] = rebase(v);
    u = nu;
    v = nv;
    if (sx !== 0n || sy !== 0n) {
      x += sx;
      y += sy;
      ({ solid, ledges } = inTheWay({ ...pose, x, y }));
    }
  }
  return { ...pose, x, y, u, v };
}
