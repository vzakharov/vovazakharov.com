import {
  type InRoomOf,
  isPortal,
  isRoom,
  opens,
  type Room,
  roomBeyond,
  roomKey,
  STEPS,
  wallsAround,
} from '@/cube/entities/world';

import { type Passing, roomBefore } from './route';
import type { Senses } from './senses';

/** `passing` gone through the other way. */
export const wayBack = (passing: Passing): Passing => ({
  ...passing,
  toward: passing.toward === 1 ? -1 : 1,
});

/** The one step into each room next to `room` that is open to it, by a door of its floor or without one. */
export function stepsFrom({ walls, rolled }: Senses, room: Room): Passing[] {
  const around = wallsAround(room);
  return STEPS.flatMap((step, side): Passing[] => {
    const wall = around[side];
    if (wall === undefined) return [];
    const { n, x, y } = roomBeyond(wall);
    if (!isRoom(n, x, y)) return [];
    if (opens(walls, room, step)) return [{ ...wall, hasLeaf: false }];
    const isDoor = walls.isDoor(wall) && !isPortal(wall, rolled);
    return isDoor ? [{ ...wall, hasLeaf: true }] : [];
  });
}

/** A room met searching outward from another: the step into it, from the room met before it; null for the first. */
export type Met = InRoomOf & { came: { by: Passing; from: Met } | null };

/** The rooms `from` can be walked to from without going through one that `isBarred`, by how few steps: itself, then ring by ring. */
export function* outward(
  senses: Senses,
  from: Room,
  isBarred: (room: string) => boolean = () => false,
): Generator<Met[]> {
  const met = new Set([roomKey(from)]);
  let ring: Met[] = [{ room: from, came: null }];
  while (ring.length > 0) {
    yield ring;
    ring = ring.flatMap((before) =>
      stepsFrom(senses, before.room).flatMap((by): Met[] => {
        const room = roomBeyond(by);
        const key = roomKey(room);
        if (met.has(key) || isBarred(key)) return [];
        met.add(key);
        return [{ room, came: { by, from: before } }];
      }),
    );
  }
}

/** The walk to a room met, from the one the search set out from. */
export function wayToMet({ came }: Met): Passing[] {
  const steps: Passing[] = [];
  for (let on = came; on !== null; on = on.from.came) steps.push(on.by);
  return steps.toReversed();
}

/** How many rooms round a room are looked through for a way to another of its sides. */
const AROUND = 20;

/** What is entered by the one step `into` it. */
export type Entrance = { into: Passing };

/** A walk into a room by the last of its `steps`. */
export type WayIn = Entrance & { steps: readonly Passing[] };

/**
 * `walk`, from `from` into `room`, ending by the way `into` it instead: left
 * where that is shortest, and round the room without going through it. Null
 * where the rooms about hold no such way.
 */
function roundTo(
  senses: Senses,
  walk: readonly Passing[],
  from: Room,
  into: Passing,
): WayIn | null {
  const goal = roomBefore(into);
  const passed = new Map(
    [from, ...walk.slice(0, -1).map((step) => roomBeyond(step))].map(
      (room, index) => [roomKey(room), index],
    ),
  );
  let best: { met: Met; index: number; rooms: number } | null = null;
  let far = 0;
  const last = roomKey(roomBeyond(into));
  for (const ring of outward(senses, goal, (room) => room === last)) {
    for (const met of ring) {
      const index = passed.get(roomKey(met.room));
      if (index === undefined) continue;
      const rooms = index + far;
      if (best === null || rooms < best.rooms) best = { met, index, rooms };
    }
    if (far === AROUND || (best !== null && best.rooms <= far + 1)) break;
    far += 1;
  }
  if (best === null) return null;
  const back = wayToMet(best.met)
    .toReversed()
    .map((step) => wayBack(step));
  return { into, steps: [...walk.slice(0, best.index), ...back, into] };
}

/** `walk`, from `from` into another room, brought round to each way into that room, by the fewest rooms found. */
export function waysIn(
  senses: Senses,
  walk: readonly Passing[],
  from: Room,
): WayIn[] {
  const last = walk.at(-1);
  if (last === undefined) return [];
  const before = roomKey(roomBefore(last));
  return stepsFrom(senses, roomBeyond(last)).flatMap((out) => {
    const into = wayBack(out);
    const way = roundTo(senses, walk, from, into);
    const isLast = roomKey(roomBefore(into)) === before;
    return way ?? (isLast ? { into, steps: walk } : []);
  });
}
