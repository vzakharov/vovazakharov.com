import assert from 'node:assert/strict';

import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';
import { type Quad, roomKey, type Vec3 } from '@/cube/entities/world';
import { stayAt } from '@/cube/features/creatures';
import { pinSpotIn } from '@/cube/features/decor';

import { type RolledNight, touching } from './nights.test-kit';
import type { CreatureAct } from './scene';
import { fromSheet, PAPER_UNIT, SHEET_MIDDLE } from './sheet';

/** Seconds from `from` to `to`, `every` so many. */
export const seconds = (from: number, to: number, every: number): number[] =>
  Array.from(
    { length: Math.max(0, Math.ceil((to - from) / every)) },
    (_, nth) => from + nth * every,
  );

/** An act on one night of its creature, by what of its faces are its body rather than what it leaves behind. */
export type Acted = {
  act: CreatureAct;
  night: RolledNight;
  isBody: (quad: Quad) => boolean;
};

/** The body of a creature as it is `since` seconds after dusk. */
export const bodyAt = ({ act, night, isBody }: Acted, since: number): Quad[] =>
  act(night.sceneAt(since)).quads.filter((quad) => isBody(quad));

/** What a creature's body goes through at each of `instants` in the room it is in, those with nothing left out. */
export const runsInto = (
  acted: Acted,
  instants: readonly number[],
): Array<{ since: number; hits: Quad[] }> =>
  instants
    .map((since) => {
      const { room } = stayAt(acted.night.stays, since);
      const here = roomKey(room);
      const own = bodyAt(acted, since).filter(
        (quad) => roomKey(quad.room) === here,
      );
      return { since, hits: touching(own, acted.night.solidsIn(room)) };
    })
    .filter(({ hits }) => hits.length > 0);

/** The orders a face may tell its corners in: from any of them, either way round. */
const ORDERS = [1, -1].flatMap((way) =>
  [0, 1, 2, 3].map((from) =>
    [0, 1, 2, 3].map((nth) => (from + way * nth + 4) % 4),
  ),
);

/** The farthest any corner of a face is from where it was, `over` being how far its room is from that one. */
function farthestOf(before: Quad, after: Quad, [over, , down]: Vec3): number {
  let least = Infinity;
  for (const order of ORDERS) {
    let far = 0;
    for (const [nth, from] of before.corners.entries()) {
      const to = after.corners[order[nth] ?? nth] ?? from;
      far = Math.max(
        far,
        Math.hypot(
          to[0] + over - from[0],
          to[1] - from[1],
          to[2] + down - from[2],
        ),
      );
      if (far >= least) break;
    }
    least = Math.min(least, far);
  }
  return least;
}

/** The farthest any corner of a body goes in `step` seconds, a room's threshold being no distance; null where it is of other faces by then. */
function jumped(acted: Acted, since: number, step: number): number | null {
  const [before, after] = [bodyAt(acted, since), bodyAt(acted, since + step)];
  if (before.length !== after.length) return null;
  let farthest = 0;
  for (const [nth, quad] of before.entries()) {
    const then = after[nth];
    if (then === undefined || then.paint !== quad.paint) return null;
    const over: Vec3 = [
      Number(then.room.x - quad.room.x),
      0,
      Number(then.room.y - quad.room.y),
    ];
    farthest = Math.max(farthest, farthestOf(quad, then, over));
  }
  return farthest;
}

type KeepsToItsRoomParams = { every: number; sinks: number; rises?: number };

/** Holds a creature, `every` so many seconds of its night, to being all in the room it is said to be in, as little through the floor or the ceiling as it `sinks` and `rises`. */
export function keepsToItsRoom(
  acted: Acted,
  { every, sinks, rises = 0 }: KeepsToItsRoomParams,
): void {
  const { nightLasts, stays } = acted.night;
  for (const since of seconds(3, nightLasts - 3, every)) {
    const { room } = stayAt(stays, since);
    const body = bodyAt(acted, since);
    assert.ok(body.length > 0);
    for (const quad of body) {
      assert.deepEqual(quad.room, room);
      for (const [, up] of quad.corners) {
        assert.ok(
          up > -sinks && up < CEILING_HEIGHT + rises,
          `${String(up)} up at ${String(since)}`,
        );
      }
    }
  }
}

type MovesSmoothlyParams = { step: number; most: number };

/** Holds a creature to moving no part of itself as far as `most` in `step` seconds, at any of `instants` or from one room to the next. */
export function movesSmoothly(
  acted: Acted,
  instants: readonly number[],
  { step, most }: MovesSmoothlyParams,
): void {
  const { night, stays } = acted.night;
  const thresholds = stays.slice(1).map(({ from }) => from - step / 2);
  for (const since of [...instants, ...thresholds]) {
    const farthest = jumped(acted, since, step);
    assert.ok(
      farthest === null || farthest < most,
      `${String(farthest)} at ${String(since)} of ${String(night)}`,
    );
  }
}

/** How far off its wall what is still on the paper may be, in room sides, and how far short of a line of it, in the drawing's units. */
const ON_PAPER = 0.012;
const OFF_LINE = 30;

/** A point of the sheet, in the drawing's units. */
type Dot = readonly [right: number, down: number];

/** What of a body is on its paper `since` seconds after dusk, by where on that. */
function onPaperAt(acted: Acted, since: number): Dot[] {
  const { inside, stays } = acted.night;
  const spot = pinSpotIn(inside(stayAt(stays, since).room));
  if (spot === null) throw new Error('No sheet where it is');
  return bodyAt(acted, since)
    .flatMap(({ corners }) => corners)
    .flatMap(([u, up, v]): Dot[] => {
      const [out, right] = fromSheet(spot, { u, v });
      if (out > ON_PAPER) return [];
      return [
        [
          SHEET_MIDDLE.right - right / PAPER_UNIT,
          SHEET_MIDDLE.down - (up - spot.hungAt) / PAPER_UNIT,
        ],
      ];
    });
}

/** The points of the lines of its drawing that a creature has off the paper from second `at` of its climb on. */
const drawnBy = ({ leaves, lines }: RolledNight['creature'], at: number) =>
  Object.entries(lines)
    .filter(([name]) => leaves[name] === at)
    .flatMap(([, { points }]) =>
      points.flatMap((right, nth): Dot[] => {
        const down = points[nth + 1];
        return nth % 2 === 1 || down === undefined ? [] : [[right, down]];
      }),
    );

/**
 * Holds a creature to being where its lines are drawn as they leave the paper,
 * and as they are back on it. What is torn off it has nothing on it by then,
 * and the first line never is.
 */
function liesWhereDrawn(acted: Acted, lines: readonly number[]): void {
  const { creature, nightLasts } = acted.night;
  for (const [nth, at] of lines.entries()) {
    const drawn = drawnBy(creature, at);
    for (const since of [at + 0.01, nightLasts - at - 0.01]) {
      const lies = onPaperAt(acted, since);
      if (lies.length === 0 && nth > 0) continue;
      for (const axis of [0, 1] as const) {
        const [along, over] = [drawn, lies].map((dots) =>
          dots.map((dot) => dot[axis]),
        );
        assert.ok(along && over);
        const [short, past] = [
          Math.min(...over) - Math.min(...along),
          Math.max(...along) - Math.max(...over),
        ];
        assert.ok(
          Math.max(short, past) < OFF_LINE,
          `${creature.name} is ${String([short, past])} short of its lines at ${String(since)}`,
        );
      }
    }
  }
}

/** Holds a creature to having nothing of itself out before a line of its drawing has left the paper, and more of it with each that does, there where that was drawn. */
export function climbsLineByLine(acted: Acted): void {
  const { leaves } = acted.night.creature;
  const lines = [...new Set(Object.values(leaves))].toSorted((a, b) => a - b);
  const [first] = lines;
  if (first === undefined) throw new Error('It climbs out of no line');
  for (const since of seconds(0, first, 0.25)) {
    assert.equal(bodyAt(acted, since).length, 0, `out by ${String(since)}`);
  }
  let faces = 0;
  for (const at of lines) {
    const now = bodyAt(acted, at + 0.01).length;
    assert.ok(now > faces, `nothing more is out at ${String(at)}`);
    faces = now;
  }
  liesWhereDrawn(acted, lines);
}

/** Holds a creature to naming the same second on every frame a sound is heard in, and answers with how many it makes. */
export function soundsOnce(
  { act, night }: Acted,
  instants: readonly number[],
): number {
  const heard = new Map<string, Set<number>>();
  for (const since of instants) {
    for (const { cue, sinceEpoch } of act(night.sceneAt(since)).sounds) {
      const key = `${cue} ${String(Math.round(sinceEpoch * 10))}`;
      heard.set(key, (heard.get(key) ?? new Set()).add(sinceEpoch));
    }
  }
  for (const [key, told] of heard) assert.equal(told.size, 1, key);
  return heard.size;
}
