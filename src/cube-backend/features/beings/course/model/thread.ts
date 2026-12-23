import { lerp } from '@/scene/shared/lib/ease';

import type { Location } from '@/cube/shared/backend-protocol';
import {
  DOORWAY_CLEAR,
  type InRoom,
  type Room,
  roomAt,
  roomBeyond,
} from '@/cube/entities/world';

import { type Course, feetOf, type Mark, type Point, pointIn } from './course';
import type { Passing } from './route';

/** The middle of a door's way through, along its wall. */
export const DOOR_MIDDLE = (DOORWAY_CLEAR.from + DOORWAY_CLEAR.to) / 2;

/** How far either side of a door's wall a body goes straight, to clear its jambs. */
const DOOR_RUN = 0.1;

/**
 * The least a line keeps off the end of a wall it goes round, and how much
 * more a body may by its own `berth`, so two bodies on one way do not walk
 * one line. A body's radius is 0.06.
 */
const OFF_CORNER = { least: 0.15, spread: 0.15 } as const;

/** How far from a corner a body starts to round it, at most. */
const ROUNDING = 0.1;
/** The points a rounded corner is drawn with, its two ends aside. */
const ROUNDED = [0.25, 0.5, 0.75] as const;

/** Passes that draw the line taut: each moves every crossing between its neighbours. */
const PULLS = 12;

/** A stop of the line: where it must pass, or a wall's line it crosses `along` within bounds. */
type Stop =
  | { at: Point }
  | { isEast: boolean; line: number; from: number; to: number; at: Point };

const pointOn = (isEast: boolean, line: number, along: number): Point =>
  isEast ? [line, along] : [along, line];

/** `point` as `[across, along]` a wall's line: its own inverse with `pointOn`. */
const wallwise = (isEast: boolean, [east, south]: Point): Point =>
  isEast ? [east, south] : [south, east];

/** What `step` holds a line in `frame` to: a wide opening's span, or straight through a door. */
function stopsOf(frame: Room, step: Passing, berth: number): Stop[] {
  const { x, y, isEast, toward, hasLeaf } = step;
  const [east, south] = [Number(x - frame.x), Number(y - frame.y)];
  const line = 1 + (isEast ? east : south);
  const start = isEast ? south : east;
  if (hasLeaf) {
    const along = start + DOOR_MIDDLE;
    return [-DOOR_RUN, 0, DOOR_RUN].map((past) => ({
      at: pointOn(isEast, line + toward * past, along),
    }));
  }
  const off = OFF_CORNER.least + OFF_CORNER.spread * berth;
  return [
    {
      isEast,
      line,
      from: start + off,
      to: start + 1 - off,
      at: pointOn(isEast, line, start + 0.5),
    },
  ];
}

/** Where the straight way from `a` to `b` crosses `stop`'s line, held to its bounds. */
function crossing(stop: Stop, a: Point, b: Point): Point {
  if (!('line' in stop)) return stop.at;
  const { isEast, line, from, to } = stop;
  const [[acrossA, alongA], [acrossB, alongB]] = [
    wallwise(isEast, a),
    wallwise(isEast, b),
  ];
  const [near, far] = [Math.abs(line - acrossA), Math.abs(acrossB - line)];
  // Both on the line itself: anywhere between them will do.
  const share = near + far === 0 ? 0.5 : near / (near + far);
  const met = lerp(alongA, alongB, share);
  return pointOn(isEast, line, Math.min(to, Math.max(from, met)));
}

/** The taut line from `from` by `stops` to `to`. */
function taut(from: Point, stops: readonly Stop[], to: Point): Point[] {
  const line: Point[] = [from, ...stops.map(({ at }) => at), to];
  for (let pull = 0; pull < PULLS; pull += 1) {
    for (const [index, stop] of stops.entries()) {
      const [a, b] = [line[index], line[index + 2]];
      if (a !== undefined && b !== undefined) {
        line[index + 1] = crossing(stop, a, b);
      }
    }
  }
  return line;
}

const apart = (a: Point, b: Point): number =>
  Math.hypot(b[0] - a[0], b[1] - a[1]);

const mixed = (a: Point, b: Point, k: number): Point => [
  lerp(a[0], b[0], k),
  lerp(a[1], b[1], k),
];

/** `line` with each of its corners turned as a body turns one. */
function rounded(line: readonly Point[]): Point[] {
  return line.flatMap((corner, index) => {
    const [before, after] = [line[index - 1], line[index + 1]];
    if (before === undefined || after === undefined) return [corner];
    const [came, goes] = [apart(before, corner), apart(corner, after)];
    if (came === 0 || goes === 0) return [];
    const reach = Math.min(ROUNDING, came / 2, goes / 2);
    const from = mixed(corner, before, reach / came);
    const to = mixed(corner, after, reach / goes);
    const curve = ROUNDED.map((k) =>
      mixed(mixed(from, corner, k), mixed(corner, to, k), k),
    );
    return [from, ...curve, to];
  });
}

const inward = (w: number): number =>
  Math.min(1 - DOOR_RUN, Math.max(DOOR_RUN, w));

/**
 * The stop that brings a body straight off a wall's line, or square to one,
 * at `at` in the room at `corner`; none for a place clear of every wall.
 */
function squared(at: Point, corner: Point): Stop[] {
  const square: Point = [
    corner[0] + inward(at[0] - corner[0]),
    corner[1] + inward(at[1] - corner[1]),
  ];
  return apart(at, square) < 1e-9 ? [] : [{ at: square }];
}

/** How far off the middle of a door's way a body still goes straight on through it. */
const IN_DOOR = 0.03;

/**
 * The stops at the start of a walk through `steps` from `from`: a body set
 * out from the middle of a doorway goes on through it, or square out of it.
 */
function leaving(
  frame: Room,
  from: Point,
  steps: readonly Passing[],
  berth: number,
): Stop[] {
  const [first, ...rest] = steps.map((step) => stopsOf(frame, step, berth));
  const step = steps[0];
  if (first === undefined || step === undefined) return squared(from, [0, 0]);
  const wall = 1 + Number(step.isEast ? step.x - frame.x : step.y - frame.y);
  const [across, along] = wallwise(step.isEast, from);
  const isIn =
    Math.abs(across - wall) < DOOR_RUN &&
    (!step.hasLeaf || Math.abs(along - DOOR_MIDDLE) < IN_DOOR);
  return isIn
    ? [...(step.hasLeaf ? first.slice(1) : first), ...rest.flat()]
    : [...squared(from, [0, 0]), ...first, ...rest.flat()];
}

/** The seconds a body off its feet or its size takes to be back on them. */
const SETTLES = 0.6;

/** How fast a body goes, in room sides a second. */
export type AtTempo = { sidesPerSecond: number };

/** How a course is walked: how fast, and by `berth`, 0 to 1, how wide round corners. */
export type Gait = AtTempo & { berth: number };

/** The room a walk of `steps` from `room` ends in. */
function lastRoom(room: Room, steps: readonly Passing[]): Room {
  const last = steps.at(-1);
  return last === undefined ? room : roomBeyond(last);
}

/**
 * The course from where a body stands at `at`, through `steps`, to `to` in
 * the room they end in, setting out at `starts`: round corners at a body's
 * distance and square through doors. A body half out of a hole, or shrunk to
 * go in one, stands up whole before it goes.
 */
export function threaded(
  at: Location,
  steps: readonly Passing[],
  to: InRoom,
  { sidesPerSecond, berth }: Gait,
  starts: number,
): Course {
  const { room, u, v, scale, yaw } = at;
  const frame = roomAt(room);
  const from: Point = [u, v];
  const { x, y } = lastRoom(frame, steps);
  const corner: Point = [Number(x - frame.x), Number(y - frame.y)];
  const goal: Point = [corner[0] + to.u, corner[1] + to.v];
  const stops = [
    ...leaving(frame, from, steps, berth),
    ...squared(goal, corner),
  ];
  const line = rounded(taut(from, stops, goal));
  const up = feetOf(at);
  const whole = scale === 1 && Math.abs(up) < 1e-9;
  const marks: Mark[] = whole
    ? []
    : [{ t: 0, east: from[0], south: from[1], up, scale }];
  let t = whole ? 0 : SETTLES;
  let was = from;
  for (const point of line) {
    t += apart(was, point) / sidesPerSecond;
    was = point;
    marks.push({ t, east: point[0], south: point[1], up: 0, scale: 1 });
  }
  return {
    room,
    starts,
    yaw,
    faces: null,
    marks,
  };
}

/** How far apart two bodies stand, in room sides; `Infinity` on different floors. */
export function distance(a: Location, b: Location): number {
  const [here, there] = [roomAt(a.room), roomAt(b.room)];
  return here.n === there.n ? apart([a.u, a.v], pointIn(here, b)) : Infinity;
}

/** The way from `a` to `b`, two bodies of one floor, in radians east to south. */
export function headingTo(a: Location, b: Location): number {
  const [east, south] = pointIn(roomAt(a.room), b);
  return Math.atan2(south - a.v, east - a.u);
}
