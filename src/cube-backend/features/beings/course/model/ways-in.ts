import {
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

/** How many rooms round a room are looked through for a way to another of its sides. */
const AROUND = 20;

/** A walk into a room by the last of its `steps`. */
export type WayIn = { into: Passing; steps: readonly Passing[] };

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
  // The step toward the goal from each room met, searching outward from it.
  const onward = new Map<string, Passing>([[roomKey(goal), into]]);
  const barred = roomKey(roomBeyond(into));
  let best: { room: Room; index: number; rooms: number } | null = null;
  let edge = [goal];
  for (let far = 0; far <= AROUND; far += 1) {
    for (const room of edge) {
      const index = passed.get(roomKey(room));
      if (index === undefined) continue;
      const rooms = index + far;
      if (best === null || rooms < best.rooms) best = { room, index, rooms };
    }
    if (best !== null && best.rooms <= far + 1) break;
    edge = edge.flatMap((room) =>
      stepsFrom(senses, room).flatMap((out) => {
        const next = roomBeyond(out);
        const key = roomKey(next);
        if (key === barred || onward.has(key)) return [];
        onward.set(key, wayBack(out));
        return [next];
      }),
    );
  }
  if (best === null) return null;
  const steps = walk.slice(0, best.index);
  let on = onward.get(roomKey(best.room));
  while (on !== undefined && on !== into) {
    steps.push(on);
    on = onward.get(roomKey(roomBeyond(on)));
  }
  return { into, steps: [...steps, into] };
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
