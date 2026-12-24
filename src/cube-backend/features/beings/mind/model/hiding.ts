import type { WithId } from '@/kernel/shared/typings';

import type { Location } from '@/cube/shared/backend-protocol';
import { roomAt, roomBeyond, roomKey, seenFrom } from '@/cube/entities/world';

import {
  type Course,
  distance,
  firstOf,
  headingTo,
  isHunting,
  type Life,
  type Met,
  outward,
  PACE,
  roomsTo,
  sampled,
  type Senses,
  standing,
  STANDS_BY,
  wayToMet,
} from '../../course';
import { endsAt, wayTo } from './pack';
import { along, COURSE_ROOMS, type Going, ROOM_MIDDLE } from './ways';

/** Rooms of walking past which how far off a quarry is is told by the crow. */
const PACED = 64;

/** Room sides one that hides has to be nearer than the one that shows itself, to take its place. */
const KEEPS = 0.5;

/** How far `life` has to its quarry, on their floor, for the one that shows itself; `Infinity` for one on another. */
function farOff({ rolled }: Senses, life: Life, now: number): number {
  const { plan, quarry, hides } = life;
  if (!isHunting(life) || quarry === null) return Infinity;
  const at = sampled(plan.course, now);
  const crow = distance(at, quarry);
  if (crow === Infinity) return Infinity;
  const rooms = roomsTo(rolled, roomAt(at.room), roomAt(quarry.room), PACED);
  const walk = Math.max(crow, Math.min(PACED, rooms <= 1 ? 0 : rooms));
  return walk + (hides ? KEEPS : 0);
}

/**
 * Of `lives`, those that keep out of their player's sight at `now`: all on
 * the player's floor but one, the nearest, or whichever is in a lunge.
 */
export function hidersOf(
  senses: Senses,
  lives: Iterable<Life>,
  now: number,
): ReadonlySet<string> {
  const packs = new Map<string, Array<WithId & { far: number }>>();
  for (const life of lives) {
    const { id, by, being } = life;
    const far = being.state === 'lunging' ? 0 : farOff(senses, life, now);
    if (far === Infinity) continue;
    packs.set(by, [...(packs.get(by) ?? []), { id, far }]);
  }
  return new Set(
    [...packs.values()].flatMap((pack) =>
      pack
        .toSorted((a, b) => a.far - b.far || (a.id < b.id ? -1 : 1))
        .slice(1)
        .map(({ id }) => id),
    ),
  );
}

/** Where one that hides looks for a room: so many rooms of walking about itself, and about its quarry. */
const LOOKS = 8;

/** Room sides an eye sees along a floor. */
const SEES = 24;

/** The rooms by which it is put off a hiding place for each on the way there that its quarry sees into. */
const SHOWN = 2;

/** The rooms within `LOOKS` of walking from `room`, without going through `barred`, by key, and how many steps lead to each. */
function about(senses: Senses, room: string, barred: string) {
  const found = new Map<string, Met & { far: number }>();
  let far = 0;
  for (const ring of outward(senses, roomAt(room), barred)) {
    for (const met of ring) found.set(roomKey(met.room), { ...met, far });
    far += 1;
    if (far > LOOKS) break;
  }
  return found;
}

/** The course of one that has yet to come near `quarry`, to as near as `isNear` has it or the last room before one they see into; null where that is `taken`. */
function coming(
  life: Life,
  going: Going,
  quarry: Location,
  isNear: (room: string) => boolean,
  isSeen: (room: string) => boolean,
  isTaken: (room: string) => boolean,
): Course | null {
  const { steps } = firstOf(wayTo(life, going, quarry), COURSE_ROOMS);
  const rooms = steps.map((step) => roomKey(roomBeyond(step)));
  const first = rooms.findIndex((room) => isSeen(room) || isNear(room));
  const last = rooms[first];
  if (last === undefined) return along(going, steps, ROOM_MIDDLE).course;
  const short = isSeen(last) ? first : first + 1;
  const ends = rooms[short - 1];
  if (ends === undefined || isTaken(ends)) return null;
  return along(going, steps.slice(0, short), ROOM_MIDDLE).course;
}

/**
 * The next way of one that another shows itself in place of: to the room
 * nearest to `quarry`, in rooms of walking, that they see nothing of from
 * anywhere in theirs, that no other hides in, and that it gets to without
 * going through theirs; to stand there turned to them. One far off comes near
 * first. Null for one in their sight with nowhere to go.
 */
export function hiding(
  life: Life,
  going: Going,
  quarry: Location,
): Course | null {
  const { senses, at, sets, others } = going;
  const seen = new Set(
    seenFrom(roomAt(quarry.room), SEES, senses.walls).map((room) =>
      roomKey(room),
    ),
  );
  const taken = new Set(
    others
      .filter((other) => other.by === life.by && isHunting(other))
      .map((other) => endsAt(other).room),
  );
  const near = about(senses, quarry.room, '');
  const [best] = [...about(senses, at.room, quarry.room)]
    .flatMap(([key, met]) => {
      if (seen.has(key) || taken.has(key)) return [];
      const off = near.get(key)?.far ?? Infinity;
      const steps = wayToMet(met);
      const shown = steps.filter((step) => seen.has(roomKey(roomBeyond(step))));
      const walk = steps.length + SHOWN * shown.length;
      return [{ key, steps, off, cost: 2 * Math.min(off, LOOKS + 1) + walk }];
    })
    .toSorted((a, b) => a.cost - b.cost);
  const isShown = seen.has(at.room);
  if (!isShown && (best === undefined || best.off === Infinity)) {
    const comes = coming(
      life,
      going,
      quarry,
      (room) => near.has(room),
      (room) => seen.has(room),
      (room) => taken.has(room),
    );
    if (comes !== null) return comes;
  }
  if (best === undefined && isShown) return null;
  if (best === undefined || best.key === at.room) {
    return standing(at, sets, STANDS_BY.stands, headingTo(at, quarry));
  }
  const sidesPerSecond = isShown ? PACE.lit : going.sidesPerSecond;
  return along({ ...going, sidesPerSecond }, best.steps, ROOM_MIDDLE).course;
}
