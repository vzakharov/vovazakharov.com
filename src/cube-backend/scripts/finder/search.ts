import { pick } from '@/kernel/shared/lib/collections';

import { themeOf } from '@/cube/entities/theme';
import {
  decodeAddress,
  type DoorWall,
  encodeAddress,
  farSideOf,
  type Find,
  fineOf,
  holesOf,
  type InRoomOf,
  isSameWall,
  type Left,
  matchesPriceOf,
  planted,
  PORTALS,
  portalsNear,
  type Room,
  roomKey,
  type Setting,
  settingOf,
  type Standing,
  UNALTERED,
} from '@/cube/entities/world';
import { findIn } from '@/cube/features/decor';
import {
  mannequinFeet,
  mannequinIn,
  SHOWER_FLOOR,
} from '@/cube/features/happenings';

import { litFrom, type Run, runOf, type Senses, type Stood } from './fire-run';
import { standBefore } from './stand';

/** The floors looked on, the showers' own aside: from the first where a fire costs its least. */
const FLOORS = { from: 10, to: 20 } as const;

/**
 * Seconds from now of when whoever is sent to a room may light its mannequin:
 * no sooner than the game has opened and a match is in hand.
 */
const LIT = { soonest: 20, latest: 200 } as const;
/** Seconds from now by which the first of the moments that will do has come. */
const WAITS = 75;
/** Seconds between two of the moments tried. */
const STEP = 5;
/** Seconds the moments that will do span at the least. */
const SPANS = 35;
/** Seconds from now to the last of them at the least. */
export const LEFT = 60;

/** Rooms each way from a portal among which a mannequin is looked for, and from a room on 13 a portal. */
const REACH = 9;
/** How many of the last minutes a portal on 13 is asked about. */
const LED = 12;
/** The minutes, counted from this one, in which that portal is to lead to the showers. */
const MINUTES = [0, 1, 2] as const;

/** Milliseconds the search goes on for once it has a room, for a better one. */
const BETTER_MS = 2500;
/** Milliseconds between two words of how the search goes. */
const WORD_MS = 200;

/** The moments, in seconds since the epoch, from the first to the last at which a fire lit runs its `run`. */
type Stretch = { from: number; to: number; run: Run };

/** A room that will do: its find, and when to light who stands there. */
type Fit = Stretch & InRoomOf & Left;

/** One with where to stand in it, and look from. */
type Sited = Fit & { at: Standing };

/** A room to open: its address, and what taking its find and burning cost together. */
export type Found = Fit & { address: string; cost: number };

/** How many rooms a search has looked into, how many had a mannequin, and how many of those a find by it. */
export type Looked = { rooms: number; mannequins: number; finds: number };

/** `things` in an order drawn from `random`. */
function shuffled<Thing>(things: readonly Thing[], random: () => number) {
  return things
    .map((thing) => ({ thing, at: random() }))
    .toSorted((a, b) => a.at - b.at)
    .map(({ thing }) => thing);
}

/** A room of floor `n`, any of them as likely. */
function roomOn(n: number, random: () => number): Room {
  const across = 2 ** (n - 1);
  const drawn = () => BigInt(Math.floor(random() * across));
  return { n, x: drawn(), y: drawn() };
}

/** Whether `wall`'s portal leads to the showers in any of `MINUTES` at `now`. */
const leadsToWater = ({ rolled }: Senses, wall: DoorWall, now: number) =>
  MINUTES.some((minutes) => {
    const at = 1000 * now + minutes * PORTALS.periodMs;
    return farSideOf({ ...wall, toward: 1 }, at, rolled)?.n === SHOWER_FLOOR;
  });

/**
 * Portals of `FLOORS` that lead to the showers about `now`, those by one room
 * of that floor drawn at random. Of the portals of any other floor few lead
 * there. But a portal of 13 leads to its own family alone, and whenever it is
 * the family's turn to lead to it, so does each portal it has led to.
 */
function portalsToWater(
  senses: Senses,
  now: number,
  random: () => number,
): DoorWall[] {
  const { rolled } = senses;
  const near = portalsNear(rolled, roomOn(SHOWER_FLOOR, random), REACH);
  const led = near.flatMap((wall) =>
    Array.from({ length: LED }, (_, minutes) => {
      const at = 1000 * now - minutes * PORTALS.periodMs;
      return farSideOf({ ...wall, toward: 1 }, at, rolled);
    }).filter((far) => far !== null),
  );
  return led.filter(
    (wall, at) =>
      wall.n >= FLOORS.from &&
      wall.n <= FLOORS.to &&
      wall.n !== SHOWER_FLOOR &&
      led.findIndex((other) => isSameWall(other, wall)) === at &&
      leadsToWater(senses, wall, now),
  );
}

/** The rooms within `REACH` of `wall`. */
function roomsBy({ n, x, y }: DoorWall): Room[] {
  const across = 2n ** BigInt(n - 1);
  const offs = Array.from({ length: 2 * REACH + 1 }, (_, i) =>
    BigInt(i - REACH),
  );
  return offs
    .flatMap((east) => offs.map((south) => ({ n, x: x + east, y: y + south })))
    .filter((room) =>
      [room.x, room.y].every((along) => along >= 0n && along < across),
    );
}

/** The longest stretch of moments from `now` on at which `stood`, lit, runs as `runOf` asks. */
export function stretchOf(
  senses: Senses,
  stood: Stood,
  now: number,
): Stretch | null {
  const { sinceEpoch, lastsFor } = stood.plan;
  const lit = litFrom(stood, senses);
  const soonest = Math.ceil(now) + LIT.soonest;
  const latest = Math.min(now + LIT.latest, sinceEpoch + lastsFor - 1);
  const stretches: Stretch[] = [];
  let going: Stretch | null = null;
  for (let at = soonest; at <= latest; at += STEP) {
    const run = runOf(senses, lit, at);
    if (run === null) {
      going = null;
      // One that is not on by then begins too late.
      if (at > now + WAITS) break;
      continue;
    }
    if (going === null) {
      going = { from: at, to: at, run };
      stretches.push(going);
    }
    going.to = at;
  }
  const fit = stretches.filter(
    ({ from, to }) =>
      to - from >= SPANS && from <= now + WAITS && to >= now + LEFT,
  );
  return fit.toSorted((a, b) => b.to - b.from - (a.to - a.from))[0] ?? null;
}

/**
 * `room` as it would be walled all round. Where its walls really are takes some
 * fifty times longer to say than whether a mannequin is in it, or a find, and
 * seldom changes the answer, so these are asked of such a room first.
 */
const walledRound = ({ looks }: Senses, room: Room): Setting => ({
  room,
  closed: [true, true, true, true],
  doors: [false, false, false, false],
  hole: null,
  ...pick(looks.room.at(room), 'grain'),
});

/** The act by which a mannequin stands in `setting`'s room at `now`, and will while somebody comes to light it. */
function standingIn(setting: Setting, now: number): Stood['plan'] | null {
  const { n } = setting.room;
  const plan = mannequinIn(setting, n, now, UNALTERED.mannequins);
  return plan !== null && plan.sinceEpoch + plan.lastsFor > now + LEFT
    ? plan
    : null;
}

/** What lies in `setting`'s room. */
const lyingIn = (setting: Setting): Find | null =>
  findIn(setting, themeOf(setting.room.n).decor);

/** `room` as one that will do at `now`, by where to stand in it, counted into `looked`; null where it is not one. */
function fitted(
  senses: Senses,
  room: Room,
  now: number,
  looked: Looked,
): Sited | null {
  const glimpse = walledRound(senses, room);
  looked.rooms += 1;
  if (standingIn(glimpse, now) === null) return null;
  looked.mannequins += 1;
  if (lyingIn(glimpse) === null) return null;
  const { walls, looks } = senses;
  const setting = settingOf(walls, looks, room, null);
  const [plan, find] = [standingIn(setting, now), lyingIn(setting)];
  if (plan === null || find === null) return null;
  looked.finds += 1;
  const [u, , v] = mannequinFeet(plan.chance);
  const at = standBefore(setting, themeOf(room.n).decor, find, { u, v });
  if (at === null) return null;
  const stretch = stretchOf(senses, { room, plan }, now);
  if (stretch === null) return null;
  return { ...stretch, room, ...pick(find, 'as', 'matches'), at };
}

type Looking = {
  senses: Senses;
  /** When to give up, in milliseconds since the epoch. */
  until: number;
  /** Called with how it goes, now and then. */
  tell?: (looked: Looked) => void;
  random?: () => number;
  /** Milliseconds since the epoch. */
  clock?: () => number;
};

/** `opened` holds the rooms to pass over, by key. */
type Fresh = Looking & { opened: ReadonlySet<string> };

/** `passed` are the addresses whose rooms to pass over. */
type Search = Looking & { passed: readonly string[] };

/** The first room that will do and those that come up soon after it, looked for in an order drawn at random. */
function fits({
  senses,
  opened,
  until,
  tell,
  random = Math.random,
  clock = Date.now,
}: Fresh): Sited[] {
  const looked: Looked = { rooms: 0, mannequins: 0, finds: 0 };
  const found: Sited[] = [];
  let ends = until;
  let told = 0;
  while (clock() < ends) {
    for (const wall of portalsToWater(senses, clock() / 1000, random)) {
      for (const room of shuffled(roomsBy(wall), random)) {
        const now = clock();
        if (now >= ends) return found;
        if (now >= told + WORD_MS) {
          tell?.({ ...looked });
          told = now;
        }
        const fit = fitted(senses, room, now / 1000, looked);
        if (fit === null || opened.has(roomKey(room))) continue;
        if (found.length === 0) ends = Math.min(until, clock() + BETTER_MS);
        found.push(fit);
      }
    }
  }
  return found;
}

/** The better room to be sent to first: a matchbox needs none of one's own, and then the more time the better. */
const byWorth = (a: Fit, b: Fit): number =>
  Number(b.as === 'matchbox') - Number(a.as === 'matchbox') || b.to - a.to;

/**
 * A room where a match lies and a mannequin stands that, set alight a little
 * from now, runs through a portal to the showers: the best of those that come
 * up soon after the first. Null where none has come up by `until`.
 */
export async function searched({
  passed,
  ...search
}: Search): Promise<Found | null> {
  const places = await Promise.all(
    passed.map(async (address) => decodeAddress(planted, address)),
  );
  const opened = new Set(
    places.filter((place) => place !== null).map(({ at }) => roomKey(at)),
  );
  const found = fits({ ...search, opened }).toSorted(byWorth);
  // A hole moves what stands in a room, and so what lies on it: a room with one was looked at wrong.
  const holeOf = await holesOf(
    planted,
    found.map(({ room }) => room),
  );
  const best = found.find(({ room }) => holeOf(room) === null);
  if (best === undefined) return null;
  const { at, ...fit } = best;
  const { room, matches } = fit;
  return {
    ...fit,
    address: await encodeAddress(planted, { hatch: null, fell: 1, at }),
    cost: matchesPriceOf(room.n, matches) + fineOf(room.n),
  };
}
