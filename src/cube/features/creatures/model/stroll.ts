import type { Named, Ranged } from '@/kernel/shared/typings';

import { lerp } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import {
  type AnyRoom,
  holesOf,
  isLevel,
  isRoom,
  mazeBuilt,
  type OfNight,
  type Passing,
  restroomIn,
  type RolledMaze,
  type Room,
  roomBeyond,
  roomKey,
  roomsTo,
  route,
  type World,
} from '@/cube/entities/world';

import type { Strolling } from './habits';

/** A night of whoever has a drawing in the restroom `hangsIn`, which it sets out from and comes back to. */
export type FromHome = OfNight & { hangsIn: Room };

/** One night's stroll: whose it is, and the seconds between setting out and coming back. */
export type StrollAsked = Named & FromHome & Strolling & { outFor: number };

/** A room a creature is in for a while, and the walls it `enters` and `leaves` it by. */
export type Visiting<By> = AnyRoom &
  Ranged & {
    enters: By;
    leaves: By;
    /** Whether this is where it was going, and it stays a while. */
    isErrand: boolean;
  };

/**
 * A room a stroll is in, `from` when `to` when in seconds since it set out.
 * Between those two instants, how it crosses the room is the creature's own.
 */
export type Visit = Visiting<Passing>;

/** Room sides walked to cross a room, from wall to wall, turns and all. */
const CROSSES = 1.1;

/**
 * Of the rooms it could walk in a straight line all its stroll, one in how many
 * it goes from home at most: it has to come back, and the maze winds.
 */
const OF_ALL_ROOMS = 6;

/** The least it ever sets out for, in rooms from home. */
const LEAST_REACH = 3;

/** Errands rolled that may come to nothing before the rest of the night goes on the ones it has. */
const TRIES = 24;

const Rolls = roll.over(
  roll.key({ night: roll.int, nth: roll.int }),
  roll.struct({
    way: roll.uniform(0, 2 * Math.PI),
    far: roll.uniform(0, 1),
    stays: roll.uniform(0, 1),
  }),
);

/** An errand: the way to it, and how long it stays there. */
type Errand = { way: readonly Passing[]; stay: number };

/** The errands of a stroll, one after another, that leave time for the way home, and that way. */
function errandsOf(
  rolled: RolledMaze,
  {
    name,
    night,
    hangsIn: home,
    outFor,
    speed,
    stays,
    withinRooms = Infinity,
  }: StrollAsked,
  barred: ReadonlySet<string>,
): Errand[] {
  const rolls = rollWith(Rolls, (path) =>
    pathHash('0')(`cube/creatures/${name}/stroll/${path}`),
  );
  const perRoom = CROSSES / speed;
  const reach = Math.min(
    withinRooms,
    Math.max(LEAST_REACH, outFor / perRoom / OF_ALL_ROOMS),
  );
  const { footingOf } = mazeBuilt(rolled);
  /** Whether it goes into `room`: whatever a creature does is done on a level floor, which none by a track has. */
  const isOpen = (room: Room): boolean =>
    !barred.has(roomKey(room)) && isLevel(footingOf(room));
  /** The way from `from` to `to`, null where it is longer than `most` rooms or leads through one that is not open. */
  const wayTo = (from: Room, to: Room, most: number): Passing[] | null => {
    if (most < 1 || roomsTo(rolled, from, to, most) === Infinity) return null;
    const steps = [...route(rolled, home.n, from, to)];
    const isClear = steps.every((step) => isOpen(roomBeyond(step)));
    return isClear && steps.length > 0 ? steps : null;
  };
  const errands: Errand[] = [];
  let at = home;
  let wayHome: Passing[] = [];
  let left = outFor;
  let failed = 0;
  for (let nth = 0; failed < TRIES; nth += 1) {
    const { way, far, stays: long } = rolls.at({ night, nth });
    const off = reach * Math.sqrt(far);
    const to = {
      ...home,
      x: home.x + BigInt(Math.round(off * Math.cos(way))),
      y: home.y + BigInt(Math.round(off * Math.sin(way))),
    };
    const stay = lerp(stays.from, stays.to, long);
    // The rooms between home and home, neither end of which is walked across.
    const most = Math.floor((left - stay) / perRoom) + 1;
    const isThere = roomKey(to) === roomKey(home) || !isRoom(to.n, to.x, to.y);
    const steps = isThere
      ? null
      : wayTo(at, to, Math.min(most - 1, withinRooms));
    const back = steps && wayTo(to, home, most - steps.length);
    if (steps === null || back === null) {
      failed += 1;
      continue;
    }
    errands.push({ way: steps, stay });
    left -= stay + steps.length * perRoom;
    at = to;
    wayHome = back;
  }
  return errands.length === 0 ? [] : [...errands, { way: wayHome, stay: 0 }];
}

/**
 * The rooms of one night's stroll, in turn, the last being the one it steps
 * home from as the stroll ends; none of them `barred` or by a track. Empty
 * where there is time or a way for no errand at all. The same for whoever asks,
 * whatever of the maze has been laid by then, though laying it may take a second.
 */
export function strolledBy(
  rolled: RolledMaze,
  asked: StrollAsked,
  barred: ReadonlySet<string>,
): Visit[] {
  const steps = errandsOf(rolled, asked, barred).flatMap(({ way, stay }) =>
    way.map((enters, nth) => ({
      enters,
      stays: nth === way.length - 1 ? stay : 0,
    })),
  );
  const { speed, outFor } = asked;
  const perRoom = CROSSES / speed;
  const rooms = steps.length - 1;
  const staying = steps.reduce((sum, { stays }) => sum + stays, 0);
  // Whatever no errand had room for is spent on those there are.
  const eased = (outFor - rooms * perRoom) / staying;
  const visits: Visit[] = [];
  let now = 0;
  for (const [nth, { enters, stays }] of steps.entries()) {
    const next = steps[nth + 1];
    if (next === undefined) break;
    const to = nth === rooms - 1 ? outFor : now + perRoom + stays * eased;
    const room = roomBeyond(enters);
    visits.push({
      room,
      from: now,
      to,
      enters,
      leaves: next.enters,
      isErrand: stays > 0,
      isRestroom: restroomIn(rolled, room) !== null,
    });
    now = to;
  }
  return visits;
}

/** `strolledBy` in `world`, whose holed room it never goes into. */
export async function strollIn(
  world: World,
  rolled: RolledMaze,
  asked: StrollAsked,
  barred: ReadonlySet<string> = new Set(),
): Promise<Visit[]> {
  const visits = strolledBy(rolled, asked, barred);
  const rooms = visits.map(({ room }) => room);
  const holeOf = await holesOf(world, rooms);
  const holed = rooms.flatMap((room) =>
    holeOf(room) === null ? [] : [roomKey(room)],
  );
  if (holed.length === 0) return visits;
  // A floor has one hole, so the second stroll is the last.
  return strollIn(world, rolled, asked, new Set([...barred, ...holed]));
}
