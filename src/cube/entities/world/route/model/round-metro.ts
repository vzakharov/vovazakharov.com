import { memo } from '@/dice/shared/lib/memo';

import { CheapestFirst, type Costed } from '@/cube/shared/lib/cheapest-first';

import type { RolledMaze } from '../../maze';
import {
  type Cell,
  type InRoomOf,
  isInnerWall,
  isSameCell,
  type Room,
  roomKey,
} from '../../room';
import { kindIn, roomBeyond, wallsAround } from '../../wall';
import { type Passing, passingBy, roomBefore, sidesBetween } from './passing';

/** How many steps of the maze's own walk are looked over before one is taken. */
const AHEAD = 64;
/** The most of them, where the metro is never out of them for `AHEAD` in a row. */
const MOST_AHEAD = 4 * AHEAD;
/** The most rooms looked through for a way round: several regions whole. */
const MOST_SEARCHED = 2 ** 15;

/** A room come to, by what, and from where; what it costs is the least a walk by it may be. */
type Reached = InRoomOf &
  Costed & { by: Passing | null; was: Reached | null; stepped: number };

/** The longest walk that is looked for among all there are, in rooms: a few thousand rooms are looked through for one at worst. */
export const NEAR_WALK = 128;

/** What a walk of at most `most` rooms is remembered by: its maze, its ends and that. */
export const walkKey = (
  rolled: RolledMaze,
  from: Room,
  to: Cell,
  most: number,
): string => [rolled.number, roomKey(from), to.x, to.y, most].join('/');

/** How many walks are remembered: those of one pack about its quarry, in a few MB. */
const WALKS_KEPT = 2 ** 8;
const walks = memo<readonly Passing[] | null>(WALKS_KEPT);

/**
 * The shortest walk from `from` to `to` through what stands open, doors among
 * it; null where it takes more than `most` rooms. It is remembered, for one
 * walk is asked for several times over: to count it, to take it, and to tell
 * which side whoever takes it comes by.
 */
export const shortest = (
  rolled: RolledMaze,
  from: Room,
  to: Cell,
  most: number,
): readonly Passing[] | null =>
  walks(walkKey(rolled, from, to, most), () =>
    searched(rolled, from, to, most),
  );

function searched(
  rolled: RolledMaze,
  from: Room,
  to: Cell,
  most: number,
): Passing[] | null {
  const crowed = sidesBetween(from, to);
  if (crowed > most) return null;
  const open = new CheapestFirst<Reached>();
  const found = new Set<string>();
  open.add({
    room: from,
    by: null,
    was: null,
    stepped: 0,
    cost: crowed,
  });
  for (;;) {
    const at = open.take();
    if (at === null || found.size > MOST_SEARCHED) return null;
    const key = roomKey(at.room);
    if (found.has(key)) continue;
    found.add(key);
    if (isSameCell(at.room, to)) {
      const walk: Passing[] = [];
      for (let back: Reached | null = at; back !== null; back = back.was)
        if (back.by !== null) walk.push(back.by);
      return walk.toReversed();
    }
    for (const wall of wallsAround(at.room)) {
      if (!isInnerWall(wall)) continue;
      const room = roomBeyond(wall);
      if (found.has(roomKey(room))) continue;
      const stepped = at.stepped + 1;
      const cost = stepped + sidesBetween(room, to);
      if (cost > most) continue;
      const kind = kindIn(rolled, wall);
      if (kind === 'wall') continue;
      const by = passingBy({ ...wall, kind });
      open.add({ room, by, was: at, stepped, cost });
    }
  }
}

/**
 * `walk` from `from`, one the maze of the metro's floor would have without it,
 * led round by what stands open now wherever the metro has taken a room of it
 * or walled it off. It is told from a stretch of `walk` at a time, so a reader
 * that stops early still pays for little more than it read, and the walk may
 * turn back over a few rooms where the way round leaves it before them.
 */
export function* roundMetro(
  rolled: RolledMaze,
  from: Room,
  walk: Iterator<Passing, void>,
): Generator<Passing, void> {
  const isMaze = (room: Room): boolean => rolled.groundOf(room) === 'maze';
  const isKept = (step: Passing): boolean =>
    isMaze(roomBefore(step)) &&
    isMaze(roomBeyond(step)) &&
    kindIn(rolled, step) !== 'wall';

  let at = from;
  /** Steps of `walk` on from `at`, and how many of them it takes to be past the last that is not kept. */
  let [ahead, lost]: [Passing[], number] = [[], 0];
  const read = (): void => {
    while (
      ahead.length - lost < AHEAD &&
      (lost === 0 || ahead.length < MOST_AHEAD)
    ) {
      const { value: step } = walk.next();
      if (step === undefined) return;
      ahead.push(step);
      if (!isKept(step)) lost = ahead.length;
    }
  };
  for (;;) {
    read();
    const step = ahead[lost === 0 ? 0 : lost - 1];
    if (step === undefined) return;
    if (lost === 0) {
      ahead.shift();
      at = roomBeyond(step);
      yield passingBy({ ...step, kind: kindIn(rolled, step) });
      continue;
    }
    const to = roomBeyond(step);
    const round = shortest(rolled, at, to, Infinity);
    if (round === null)
      throw new Error(`No way from ${roomKey(at)} to ${roomKey(to)}`);
    // The way round may come upon the walk further on than where it was to.
    const places = new Map([
      [roomKey(at), 0],
      ...round.map((by, nth) => [roomKey(roomBeyond(by)), nth + 1] as const),
    ]);
    const rest = ahead.slice(lost);
    const met = rest.findLastIndex((by) => places.has(roomKey(roomBeyond(by))));
    const until = rest[met];
    at = roomBeyond(until ?? step);
    [ahead, lost] = [rest.slice(met + 1), 0];
    yield* round.slice(0, places.get(roomKey(at)));
  }
}
