/**
 * Lights mannequins floor by floor with the clock running fast, and says what
 * becomes of them: jumps and minutes to the shower, and from there to where it
 * stands by a player who is offline or stands, or kills one who walks on or
 * runs, the longest a decision took, and how many were still at it when the
 * simulated days ran out. For a player who
 * runs after it to the water, it says how many could have kept behind it by how
 * late they were at its doors, each leading elsewhere once its minute is over.
 *
 *   pnpm beings:simulate [--floors 6,13,20,30,45,60] [--each 10] [--days 3]
 *                    [--pack 1,3,5,10] [--as offline,stands,walks,runs,owns] [--seed 0] [--dry] [--trace]
 *
 * One who `owns` the room they lit it in stays there till a minute after it
 * stands outside, then strikes a match and walks out: no death may come before,
 * and the seconds from the strike to it are told.
 *
 * With `--pack 1,3,5,10`, that many are lit at once by one player instead, who
 * stands, or stands in a room of theirs, till all stand by, strikes a match and
 * then walks off: `lib/pack-simulated.ts` says what is told of them.
 *
 * `--dry` stops at the water; `--trace` prints every course set out on.
 */
import { parseArgs } from 'node:util';

import { type Location, MATCH_BURNS_FOR } from '@/cube/shared/backend-protocol';
import { RUN_SPEED, WALK_SPEED } from '@/cube/shared/lib/body';
import {
  type Facing,
  farSideOf,
  PORTALS,
  type Room,
  roomAt,
  roomKey,
} from '@/cube/entities/world';

import { Rooms } from '@/cube-backend/entities/presence';
import { beingsOf, type Life } from '@/cube-backend/features/beings';
import {
  anyRoom,
  chances,
  standsIn,
  strolled,
  TOLD_MS,
} from '@/cube-backend/features/simulated-player';

import { packed } from './lib/pack-simulated';
import {
  BEGINS,
  between,
  DAY,
  type Hunted,
  idle,
  middle,
  said,
  senses,
} from './lib/simulated';

const PLAYERS = ['offline', 'stands', 'walks', 'runs', 'owns'] as const;
type Player = (typeof PLAYERS)[number];

const { values } = parseArgs({
  options: {
    floors: { type: 'string', default: '6,9,13,20,30,45,60' },
    each: { type: 'string', default: '10' },
    days: { type: 'string', default: '3' },
    as: { type: 'string', default: PLAYERS.join(',') },
    dry: { type: 'boolean', default: false },
    trace: { type: 'boolean', default: false },
    seed: { type: 'string', default: '0' },
    pack: { type: 'string' },
  },
});

/** What became of one mannequin, its moments in milliseconds since the epoch. */
type Run = Hunted & {
  ignited: number;
  jumps: number;
  /** The seconds after it a player may be at every door on its way to the water and still follow. */
  slack: number;
  doused: number | null;
  hops: number;
  /** When a player in a room of their own struck a match to leave it by. */
  struck: number | null;
};

const isSameWay = (a: Facing | null, b: Facing | null): boolean =>
  a === b ||
  (a !== null &&
    b !== null &&
    roomKey(a) === roomKey(b) &&
    a.isEast === b.isEast &&
    a.toward === b.toward);

/** Seconds past `at` for which `door` leads where it does at `at`. */
function leadsFor(door: Facing, at: number): number {
  const { periodMs } = PORTALS;
  const led = farSideOf(door, at);
  let turns = (Math.floor(at / periodMs) + 1) * periodMs;
  while (isSameWay(led, farSideOf(door, turns)) && turns < at + 10 * periodMs)
    turns += periodMs;
  return (turns - at) / 1000;
}

/** Counts into `run` what `life`, just stored, has come to since `was`. */
function counted(run: Run, was: Life, life: Life): void {
  const { being, plan } = life;
  const { course, next } = plan;
  if (roomAt(course.room).n !== roomAt(was.plan.course.room).n) {
    if (run.doused === null) run.jumps += 1;
    else run.hops += 1;
  }
  const { next: led } = was.plan;
  if (run.doused === null && led.do === 'through' && life !== was) {
    const { room, isEast, toward } = led.door;
    const door = { ...roomAt(room), isEast, toward };
    run.slack = Math.min(run.slack, leadsFor(door, course.starts));
  }
  if (being.state === 'doused') run.doused ??= being.since;
  const lasts = 1000 * (course.marks.at(-1)?.t ?? 0);
  // No other course of an avenger takes an hour.
  if (being.state === 'hunting' && lasts > 3_600_000) {
    run.stoodBy ??= course.starts;
  }
  if (values.trace) {
    const at = ((course.starts - run.ignited) / 1000).toFixed(1);
    said(`${at} ${being.state} ${course.room} ${next.do}`);
  }
}

/** One mannequin of `floor`, ignited and followed until it kills, or stands by who keeps still, or `days` are over. */
function ran(floor: number, player: Player, seed: number, days: number): Run {
  const chance = chances(seed);
  const room = anyRoom(floor, chance);
  const ignited = BEGINS + Math.floor(chance() * DAY);
  const run: Run = {
    ignited,
    jumps: 0,
    slack: Infinity,
    doused: null,
    hops: 0,
    stoodBy: null,
    struck: null,
    killed: null,
    slowest: 0,
  };
  let last: Life | null = null;
  // On the move, a player is on the way to `at` from `was`.
  let [at, was]: [Room, Room | null] = [room, null];
  const rooms = new Rooms();
  const page = player === 'offline' ? null : rooms.join('who', idle);
  const stand = (pose: Location): void => {
    page?.move({ pose, watch: [pose.room] });
  };
  stand(standsIn(room));
  const beings = beingsOf({
    senses,
    rows: {
      all: () => [],
      put: (life) => {
        counted(run, last ?? life, life);
        last = life;
      },
      drop: idle,
    },
    show: idle,
    seen: (key) => rooms.seen(key),
    watched: (key) => rooms.watched(key),
    bodyOf: () => null,
    isOwn: (_, key) => player === 'owns' && key === roomKey(room),
    burnsUntil: () =>
      run.struck === null ? 0 : run.struck + 1000 * MATCH_BURNS_FOR,
    kill: (_, death) => {
      run.killed = death.at;
    },
    owes: idle,
    settle: idle,
  });
  const timed = <Answer>(act: () => Answer): Answer => {
    const from = performance.now();
    const answer = act();
    run.slowest = Math.max(run.slowest, performance.now() - from);
    return answer;
  };
  const tickedAt = (moment: number) => timed(() => beings.tick(moment));
  timed(() => {
    beings.ignite({ room, beat: 0, feet: standsIn(room), by: 'who' }, ignited);
  });
  const moves = player === 'walks' || player === 'runs' || player === 'owns';
  const stride = 1000 / (player === 'runs' ? RUN_SPEED : WALK_SPEED);
  const isOver = () =>
    run.killed !== null ||
    (!moves && run.stoodBy !== null) ||
    (values.dry && run.doused !== null);
  let [now, moved] = [ignited, ignited];
  while (!isOver() && now < ignited + days * DAY) {
    const due = tickedAt(now);
    if (due === null) break;
    const leaves = (run.stoodBy ?? Infinity) + 60_000;
    if (player === 'owns' && now >= leaves) {
      run.struck ??= now;
    }
    // A player on the move does so only while hunted: the chase is what is timed.
    if (
      !moves ||
      run.doused === null ||
      (player === 'owns' && run.struck === null)
    ) {
      now = Math.max(now + 1, Math.min(due, leaves));
      moved = now;
      continue;
    }
    // As a page does, it tells of its way ten times a second.
    now += TOLD_MS;
    if (was === null || now >= moved + stride) {
      [was, at] = [at, strolled(at, was, chance())];
      moved = now;
    }
    const pose = between(was, at, (now - moved) / stride);
    stand(pose);
    beings.whereabouts('who', pose, now, false);
  }
  return run;
}

/** How late at a door, in seconds, a player running after a being may be. */
const LATE = [1, 3, 6, 12, 25];

/** The minutes from one moment to another of each run that came to both. */
const minutes = (
  runs: readonly Run[],
  from: (run: Run) => number | null,
  to: (run: Run) => number | null,
): number[] =>
  runs.flatMap((run) => {
    const [begins, ends] = [from(run), to(run)];
    return begins === null || ends === null ? [] : [(ends - begins) / 60_000];
  });

const [each, days] = [Number(values.each), Number(values.days)];
const { pack, seed } = values;
const floors = values.floors.split(',').map(Number);
const seeded = Number(seed);
const asked = new Set(pack === undefined ? values.as.split(',') : []);
for (const many of pack?.split(',').map(Number) ?? []) {
  for (const floor of floors) {
    packed({ many, onFloor: floor, each, days, seed: seeded });
  }
}

said('median (most); minutes of the world, milliseconds of the machine');
for (const player of PLAYERS.filter((name) => asked.has(name))) {
  for (const floor of floors) {
    const runs = Array.from({ length: each }, (_, at) =>
      ran(floor, player, (seeded + at) * 7919 + floor, days),
    );
    const doused = minutes(
      runs,
      ({ ignited }) => ignited,
      (run) => run.doused,
    );
    const isStill = player !== 'walks' && player !== 'runs';
    const fled = minutes(
      runs,
      (run) => run.struck,
      (run) => run.killed,
    ).map((lasted) => 60 * lasted);
    const met = minutes(
      runs,
      (run) => run.doused,
      (run) => (isStill ? run.stoodBy : run.killed),
    );
    said(
      [
        `floor ${floor}, ${player}:`,
        `jumps ${middle(runs.map(({ jumps }) => jumps))},`,
        `to water ${middle(doused)} min,`,
        `then jumps ${middle(runs.map(({ hops }) => hops))},`,
        `to ${isStill ? 'standing by' : 'the kill'} ${middle(met)} min;`,
        ...(player === 'owns'
          ? [
              `from the match to the kill ${middle(fled)} s, killed before it ${runs.filter(({ struck, killed }) => killed !== null && struck === null).length};`,
            ]
          : []),
        `within ${LATE.map((late) => `${late} s ${runs.filter(({ slack }) => slack >= late).length}`).join(', ')} still behind it;`,
        `not doused ${each - doused.length}, ${isStill ? 'not stood by' : 'not killed'} ${each - met.length} of ${each};`,
        `slowest look ${middle(runs.map(({ slowest }) => slowest))} ms`,
      ].join(' '),
    );
  }
}
