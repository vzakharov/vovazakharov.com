/**
 * Lights mannequins floor by floor with the clock running fast, and says what
 * becomes of them: jumps and minutes to the shower, and from there to a player
 * who is offline, stands, walks on or runs, the longest a decision took, and
 * how many were still at it when the simulated days ran out.
 *
 *   pnpm beings:simulate [--floors 2,6,13,20,30,45,60] [--each 10] [--days 3]
 *                    [--as offline,stands,walks,runs] [--seed 0] [--dry] [--trace]
 *
 * `--dry` stops at the water; `--trace` prints every course set out on.
 */
import { parseArgs } from 'node:util';

import type { Location } from '@/cube/shared/backend-protocol';
import { EYE_HEIGHT, RUN_SPEED, WALK_SPEED } from '@/cube/shared/lib/body';
import {
  maze,
  mazeDoored,
  opens,
  planted,
  type Room,
  roomAt,
  roomKey,
  stepped,
  STEPS,
} from '@/cube/entities/world';
import { SHOWER_FLOOR, showerIn } from '@/cube/features/happenings';

import { beingsOf, type Life, sensed } from '@/cube-backend/features/beings';

const PLAYERS = ['offline', 'stands', 'walks', 'runs'] as const;
type Player = (typeof PLAYERS)[number];

const { values } = parseArgs({
  options: {
    floors: { type: 'string', default: '2,6,9,13,20,30,45,60' },
    each: { type: 'string', default: '10' },
    days: { type: 'string', default: '3' },
    as: { type: 'string', default: PLAYERS.join(',') },
    dry: { type: 'boolean', default: false },
    trace: { type: 'boolean', default: false },
    seed: { type: 'string', default: '0' },
  },
});

const said = (line: string): void => {
  process.stdout.write(`${line}\n`);
};

const DAY = 86_400_000;
const BEGINS = Date.UTC(2026, 11, 23);
const walls = mazeDoored(maze(planted.seed));

const standsIn = (room: Room): Location => ({
  room: roomKey(room),
  u: 0.5,
  v: 0.5,
  eyeAbove: EYE_HEIGHT,
  scale: 1,
  yaw: 0,
});

/** The next room of a player who keeps walking, seldom back the way they came. */
function strolled(room: Room, was: Room | null, chance: number): Room {
  const ways = STEPS.filter((step) => opens(walls, room, step)).map((step) =>
    stepped(room, step),
  );
  const on = ways.filter(
    (way) => was === null || roomKey(way) !== roomKey(was),
  );
  const from = on.length > 0 ? on : ways;
  return from[Math.floor(chance * from.length)] ?? room;
}

/** A small generator, so a run can be run again. */
function chances(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2 ** 31;
    return state / 2 ** 31;
  };
}

/** What became of one mannequin, its moments in milliseconds since the epoch. */
type Run = {
  ignited: number;
  jumps: number;
  doused: number | null;
  hops: number;
  killed: number | null;
  slowest: number;
};

/** Counts into `run` what `life`, just stored, has come to since `was`. */
function counted(run: Run, was: Life, life: Life): void {
  const { being, plan } = life;
  const { course, next } = plan;
  if (roomAt(course.room).n !== roomAt(was.plan.course.room).n) {
    if (run.doused === null) run.jumps += 1;
    else run.hops += 1;
  }
  if (being.state === 'doused') run.doused ??= being.since;
  if (values.trace) {
    const at = ((course.starts - run.ignited) / 1000).toFixed(1);
    said(`${at} ${being.state} ${course.room} ${next.do}`);
  }
}

const nothing = (): void => undefined;

/** One mannequin of `floor`, ignited and followed until it kills or `days` are over. */
function ran(
  senses: Awaited<ReturnType<typeof sensed>>,
  floor: number,
  player: Player,
  seed: number,
  days: number,
): Run {
  const chance = chances(seed);
  const across = Math.min(2 ** (floor - 1), 2 ** 52);
  const pick = () => BigInt(Math.floor(chance() * across));
  const room = { n: floor, x: pick(), y: pick() };
  const ignited = BEGINS + Math.floor(chance() * DAY);
  const run: Run = {
    ignited,
    jumps: 0,
    doused: null,
    hops: 0,
    killed: null,
    slowest: 0,
  };
  let last: Life | null = null;
  let [at, was]: [Room, Room | null] = [room, null];
  const beings = beingsOf({
    senses,
    rows: {
      all: () => [],
      put: (life) => {
        counted(run, last ?? life, life);
        last = life;
      },
      drop: nothing,
    },
    show: nothing,
    watched: (key) => player !== 'offline' && key === roomKey(at),
    kill: (_, death) => {
      run.killed = death.at;
    },
    settle: nothing,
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
  const moves = player === 'walks' || player === 'runs';
  const stride = 1000 / (player === 'runs' ? RUN_SPEED : WALK_SPEED);
  const isOver = () =>
    run.killed !== null || (values.dry && run.doused !== null);
  let [now, moved] = [ignited, ignited];
  while (!isOver() && now < ignited + days * DAY) {
    const due = tickedAt(now);
    if (due === null) break;
    // A player on the move does so only while hunted: the chase is what is timed.
    if (!moves || run.doused === null) {
      now = Math.max(now + 1, due);
      moved = now;
      continue;
    }
    now = Math.max(now + 100, Math.min(due, moved + stride));
    if (now >= moved + stride) {
      [was, at] = [at, strolled(at, was, chance())];
      moved = now;
      beings.whereabouts('who', standsIn(at), now, false);
    }
  }
  return run;
}

const middle = (numbers: readonly number[]): string => {
  const sorted = numbers.toSorted((a, b) => a - b);
  const at = sorted[Math.floor(sorted.length / 2)];
  const most = sorted.at(-1);
  return at === undefined || most === undefined
    ? '—'
    : `${at.toFixed(1)} (${most.toFixed(0)})`;
};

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
const asked = new Set(values.as.split(','));
const senses = await sensed(showerIn, SHOWER_FLOOR);

said('median (most); minutes of the world, milliseconds of the machine');
for (const player of PLAYERS.filter((name) => asked.has(name))) {
  for (const floor of values.floors.split(',').map(Number)) {
    const runs = Array.from({ length: each }, (_, at) =>
      ran(
        senses,
        floor,
        player,
        (Number(values.seed) + at) * 7919 + floor,
        days,
      ),
    );
    const doused = minutes(
      runs,
      ({ ignited }) => ignited,
      (run) => run.doused,
    );
    const killed = minutes(
      runs,
      (run) => run.doused,
      (run) => run.killed,
    );
    said(
      [
        `floor ${floor}, ${player}:`,
        `jumps ${middle(runs.map(({ jumps }) => jumps))},`,
        `to water ${middle(doused)} min,`,
        `then jumps ${middle(runs.map(({ hops }) => hops))},`,
        `to the kill ${middle(killed)} min;`,
        `not doused ${each - doused.length}, not killed ${each - killed.length} of ${each};`,
        `slowest look ${middle(runs.map(({ slowest }) => slowest))} ms`,
      ].join(' '),
    );
  }
}
