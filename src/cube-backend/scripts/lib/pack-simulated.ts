/**
 * Several mannequins lit by one player at once, followed till all stand by
 * them, through a match struck and out, to the kill. What is told of them: how
 * often two bodies were within a body's width of each other and how often two
 * were on their way to one portal, by how many of the ways into the player's
 * room they came, how far apart they stand, and the widest arc about the
 * player with none of them in it, before a match and as it burns: of three
 * spread evenly, 120 degrees.
 */
import type { Seeded } from '@/kernel/shared/typings';

import { type Location, MATCH_BURNS_FOR } from '@/cube/shared/backend-protocol';
import { BODY_RADIUS, WALK_SPEED } from '@/cube/shared/lib/body';
import {
  isRoom,
  type Room,
  roomAt,
  roomKey,
  stepped,
  STEPS,
} from '@/cube/entities/world';

import { Rooms } from '@/cube-backend/entities/presence';
import {
  beingsOf,
  distance,
  endOf,
  firstOf,
  headingTo,
  type Life,
  roomBefore,
  route,
  sampled,
} from '@/cube-backend/features/beings';
import {
  anyRoom,
  chances,
  standsIn,
  strolled,
  TOLD_MS,
} from '@/cube-backend/features/simulated-player';

import {
  BEGINS,
  between,
  DAY,
  type Hunted,
  idle,
  middle,
  said,
  senses,
} from './simulated';

type Packed = Seeded & {
  many: number;
  onFloor: number;
  each: number;
  days: number;
};

/** What came of one pack. */
type Told = Hunted & {
  doused: number;
  /** Seconds from the first step after the match to the kill. */
  lasted: number;
  /** Deaths dealt while the match burnt, or in the player's own room. */
  wrongly: number;
  /** Hunts going on after the kill. */
  onwards: number;
  /** Looks at the pack with two bodies near the player in one place, and all of them. */
  crowded: number;
  looks: number;
  /** Portals two were on their way to at once. */
  shared: number;
  /** The ways into the player's room they came by, and how many there are. */
  cameBy: number;
  ways: number;
  /** Room sides between the two that stand nearest each other. */
  nearestTwo: number;
  /** The widest arc about the player with none of them in it, in degrees, and the same as a match burns. */
  openArc: number;
  openArcLit: number;
  nearestLit: number;
};

/** The rooms around `room` that open into it. */
const around = (room: Room): Room[] =>
  STEPS.map((step) => stepped(room, step)).filter(
    (next) =>
      isRoom(next.n, next.x, next.y) &&
      firstOf(route(senses.rolled, room.n, next, room), 1).whole,
  );

/** The portal a being is on its way to, by its wall. */
const doorOf = ({ plan: { next } }: Life): string | null =>
  next.do === 'through'
    ? `${next.door.room} ${String(next.door.isEast)}`
    : null;

/** The widest arc about `at` that none of `bodies` is in, in degrees. */
function widestArc(at: Location, bodies: readonly Location[]): number {
  const ways = bodies
    .map((body) => (headingTo(at, body) * 180) / Math.PI)
    .toSorted((a, b) => a - b);
  const [first = 0] = ways;
  return Math.max(
    ...ways.map((way, index) => (ways[index + 1] ?? first + 360) - way),
  );
}

/** Room sides between the two of `bodies` nearest each other. */
const leastApart = (bodies: readonly Location[]): number =>
  Math.min(
    ...bodies.flatMap((body, index) =>
      bodies.slice(index + 1).map((other) => distance(body, other)),
    ),
  );

/** Up to three rooms either way, by `chance`. */
const strayed = (chance: number): bigint => BigInt(Math.floor(chance * 7) - 3);

/** Room sides from `at` to the nearest of `bodies`. */
const nearestTo = (at: Location, bodies: readonly Location[]): number =>
  Math.min(...bodies.map((body) => distance(body, at)));

/** Room sides from the player within which two bodies in one place are seen. */
const IN_SIGHT = 4;

function ran(
  { many, onFloor, days }: Packed,
  seed: number,
  isOwner: boolean,
): Told {
  const chance = chances(seed);
  const room = anyRoom(onFloor, chance);
  const begins = BEGINS + Math.floor(chance() * DAY);
  const told: Told = {
    doused: 0,
    stoodBy: null,
    killed: null,
    wrongly: 0,
    onwards: 0,
    crowded: 0,
    looks: 0,
    shared: 0,
    cameBy: 0,
    ways: around(room).length,
    nearestTwo: Infinity,
    openArc: 360,
    openArcLit: 360,
    lasted: 0,
    nearestLit: Infinity,
    slowest: 0,
  };
  const lives = new Map<string, Life>();
  const rooms = new Rooms();
  const page = rooms.join('who', idle);
  let pose = standsIn(room);
  let burns = 0;
  const beings = beingsOf({
    senses,
    rows: {
      all: () => [],
      put: (life) => {
        const was = lives.get(life.id);
        lives.set(life.id, life);
        const door = doorOf(life);
        if (door === null || (was !== undefined && doorOf(was) === door))
          return;
        const isShared = [...lives.values()].some(
          (other) => other.id !== life.id && doorOf(other) === door,
        );
        if (isShared) told.shared += 1;
      },
      drop: (id) => {
        lives.delete(id);
      },
    },
    show: idle,
    seen: (key) => rooms.seen(key),
    watched: (key) => rooms.watched(key),
    bodyOf: () => null,
    isOwn: (_, key) => isOwner && key === roomKey(room),
    burnsUntil: () => burns,
    kill: (_, { at }) => {
      told.killed ??= at;
      if (at < burns || (isOwner && pose.room === roomKey(room)))
        told.wrongly += 1;
    },
    owes: idle,
    settle: idle,
  });
  const timed = <Answer>(act: () => Answer): Answer => {
    const from = performance.now();
    const answer = act();
    told.slowest = Math.max(told.slowest, performance.now() - from);
    return answer;
  };
  const tickedAt = (moment: number) => timed(() => beings.tick(moment));
  const near = (now: number, isIt = (_: Life): boolean => true): Location[] =>
    [...lives.values()]
      .filter((life) => isIt(life))
      .map(({ plan }) => sampled(plan.course, now))
      .filter((body) => distance(body, pose) < IN_SIGHT);
  const looked = (now: number): void => {
    const bodies = near(now, ({ being }) => being.state === 'hunting');
    if (bodies.length < 2) return;
    told.looks += 1;
    if (leastApart(bodies) < 2 * BODY_RADIUS) told.crowded += 1;
  };
  const standBy = (now: number): boolean =>
    lives.size === many &&
    [...lives.values()].every(
      ({ being, plan }) =>
        being.state === 'hunting' && endOf(plan.course) > now + 3_600_000,
    );
  const stepsAt = (now: number): void => {
    page.move({ pose, watch: [pose.room] });
    timed(() => {
      beings.whereabouts('who', pose, now, false);
    });
  };

  page.move({ pose, watch: [pose.room] });
  for (let nth = 0; nth < many; nth += 1) {
    const [east, south] = [strayed(chance()), strayed(chance())];
    const off = { ...room, x: room.x + east, y: room.y + south };
    const from = isRoom(off.n, off.x, off.y) ? off : room;
    timed(() => {
      const lit = { room: from, beat: nth, feet: standsIn(from), by: 'who' };
      beings.ignite(lit, begins);
    });
  }
  stepsAt(begins);
  const cameBy = new Set<string>();
  const wasIn = new Map<string, string>();
  let now = begins;
  while (now < begins + days * DAY && !standBy(now)) {
    const due = tickedAt(now);
    looked(now);
    for (const { id, being, plan } of lives.values()) {
      const at = sampled(plan.course, now).room;
      const was = wasIn.get(id);
      const isIn = being.state === 'hunting' && at === pose.room;
      if (isIn && was !== undefined && was !== at) cameBy.add(was);
      wasIn.set(id, at);
    }
    const isNear = near(now).length > 1;
    now = Math.max(
      now + 1,
      Math.min(due ?? Infinity, isNear ? now + TOLD_MS : Infinity),
    );
  }
  told.doused = [...lives.values()].filter(
    ({ being }) => being.state !== 'lit',
  ).length;
  if (!standBy(now)) return told;
  told.stoodBy = now;
  now += 1000;
  const standing = near(now);
  for (const body of standing) {
    if (body.room === pose.room) continue;
    const here = roomAt(body.room);
    const last = [...route(senses.rolled, onFloor, here, room)].at(-1);
    if (last !== undefined) cameBy.add(roomKey(roomBefore(last)));
  }
  told.cameBy = cameBy.size;
  told.nearestTwo = leastApart(standing);
  told.openArc = widestArc(pose, standing);

  // The match, struck by one who stands two seconds and then walks off.
  burns = now + 1000 * MATCH_BURNS_FOR;
  const walks = now + 2000;
  const stride = 1000 / WALK_SPEED;
  let [at, was, moved]: [Room, Room, number] = [room, room, walks];
  const ends = now + 1_800_000;
  // Asked for afresh each time, since a call of the beings' sets it.
  const killedAt = (): number | null => told.killed;
  while (killedAt() === null && now < ends) {
    tickedAt(now);
    looked(now);
    if (now === walks - TOLD_MS) {
      const lit = near(now);
      told.openArcLit = widestArc(pose, lit);
      told.nearestLit = nearestTo(pose, lit);
    }
    now += TOLD_MS;
    if (now < walks || killedAt() !== null) continue;
    if (at === was || now >= moved + stride) {
      [was, at] = [at, strolled(at, was, chance())];
      moved = now;
    }
    pose = between(was, at, (now - moved) / stride);
    stepsAt(now);
  }
  if (told.killed !== null) {
    told.lasted = (told.killed - walks) / 1000;
    told.onwards = [...lives.values()].filter(
      ({ being, quarry, plan }) =>
        quarry !== null && being.state !== 'homing' && plan.next.do !== 'home',
    ).length;
  }
  return told;
}

/** The middle one of what is `read` off `runs`, and the greatest. */
const middleOf = (runs: readonly Told[], read: (run: Told) => number) =>
  middle(runs.map((run) => read(run)));

const sum = (numbers: readonly number[]): number =>
  numbers.reduce((all, one) => all + one, 0);

/** Runs `each` packs of `many` on `floor` and says what came of them, of a player in a room of their own and of one in anyone's. */
export function packed(asked: Packed): void {
  const { many, onFloor, each, seed } = asked;
  for (const isOwner of [false, true]) {
    const runs = Array.from({ length: each }, (_, at) =>
      ran(asked, (seed + at) * 7919 + onFloor, isOwner),
    );
    const stood = runs.filter(({ stoodBy }) => stoodBy !== null);
    said(
      [
        `floor ${onFloor}, ${many} after one who ${isOwner ? 'owns the room' : 'stands'}:`,
        `all put out ${runs.filter(({ doused }) => doused === many).length}, all stood by ${stood.length}, killed ${runs.filter(({ killed }) => killed !== null).length} of ${each};`,
        `killed wrongly ${sum(runs.map(({ wrongly }) => wrongly))}, hunting on ${sum(runs.map(({ onwards }) => onwards))};`,
        `portals shared ${sum(runs.map(({ shared }) => shared))};`,
        `two in one place in ${sum(runs.map(({ crowded }) => crowded))} looks of ${sum(runs.map(({ looks }) => looks))};`,
        `came by ${middleOf(stood, ({ cameBy }) => cameBy)} of ${middleOf(stood, ({ ways }) => ways)} ways;`,
        `apart ${stood.map(({ nearestTwo }) => nearestTwo.toFixed(2)).join(' ')};`,
        `widest arc ${middleOf(stood, ({ openArc }) => openArc)}, from a match ${middleOf(stood, ({ openArcLit }) => openArcLit)}, nearest then ${stood.map(({ nearestLit }) => nearestLit.toFixed(2)).join(' ')};`,
        `to the kill ${middleOf(stood, ({ lasted }) => lasted)} s;`,
        `slowest look ${middle(runs.map(({ slowest }) => slowest))} ms`,
      ].join(' '),
    );
  }
}
