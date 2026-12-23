/**
 * Lights mannequins floor by floor with the clock running fast, and says what
 * becomes of them: jumps and minutes to the shower, and from there to a player
 * who is offline, stands, walks on or runs, the longest a decision took, and
 * how many were still at it when the simulated days ran out.
 *
 *   pnpm beings:cube [--floors 2,6,13,20,30,45,60] [--each 10] [--days 3] [--as offline]
 */
import { parseArgs } from 'node:util';

import { RUN_SPEED, WALK_SPEED } from '@/cube/shared/lib/body';
import type { Location } from '@/cube/shared/backend-protocol';
import {
  opens,
  mazeDoored,
  maze,
  planted,
  type Room,
  roomKey,
  roomNamed,
  STEPS,
  stepped,
} from '@/cube/entities/world';
import { SHOWER_FLOOR, showerIn } from '@/cube/features/happenings';

import {
  type Beings,
  beingsOf,
  type Life,
  sensed,
} from '@/cube-backend/features/beings';

const PLAYERS = ['offline', 'stands', 'walks', 'runs'] as const;
type Player = (typeof PLAYERS)[number];

const { values } = parseArgs({
  options: {
    floors: { type: 'string', default: '2,6,9,13,20,30,45,60' },
    each: { type: 'string', default: '10' },
    days: { type: 'string', default: '3' },
    as: { type: 'string', default: PLAYERS.join(',') },
  },
});

const DAY = 86_400_000;
const BEGINS = Date.UTC(2026, 11, 23);
const walls = mazeDoored(maze(planted.seed));

const standsIn = (room: Room): Location => ({
  room: roomKey(room),
  u: 0.5,
  v: 0.5,
  eyeAbove: 0.32,
  scale: 1,
  yaw: 0,
});

/** The next room of a player who keeps walking, seldom back the way they came. */
function strolled(room: Room, was: Room | null, chance: number): Room {
  const ways = STEPS.filter((step) => opens(walls, room, step)).map((step) =>
    stepped(room, step),
  );
  const on = ways.filter((next) => was === null || roomKey(next) !== roomKey(was));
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

type Run = {
  jumps: number;
  doused: number | null;
  hops: number;
  killed: number | null;
  slowest: number;
  looks: number;
};

/** One mannequin of `floor`, lit and followed until it kills or `days` are over. */
function ran(
  senses: Awaited<ReturnType<typeof sensed>>,
  floor: number,
  player: Player,
  seed: number,
  days: number,
): Run {
  const chance = chances(seed);
  const across = 2 ** (floor - 1);
  const pick = () => BigInt(Math.floor(chance() * Math.min(across, 2 ** 52)));
  const room = { n: floor, x: pick(), y: pick() };
  const run: Run = { jumps: 0, doused: null, hops: 0, killed: null, slowest: 0, looks: 0 };
  let life: Life | null = null;
  let at = room;
  let was: Room | null = null;
  const beings: Beings = beingsOf({
    senses,
    kept: {
      all: () => [],
      put: (next) => {
        const from = life === null ? floor : roomNamed(life.plan.course.room).n;
        if (roomNamed(next.plan.course.room).n !== from) {
          if (run.doused === null) run.jumps += 1;
          else run.hops += 1;
        }
        if (run.doused === null && next.being.state === 'doused') {
          run.doused = next.being.since;
        }
        life = next;
      },
      drop: () => {},
    },
    show: () => {},
    watched: (key) => player !== 'offline' && key === roomKey(at),
    kill: (_, death) => {
      run.killed = death.at;
    },
    settle: () => {},
  });
  const timed = <Answer>(act: () => Answer): Answer => {
    const from = performance.now();
    const answer = act();
    run.slowest = Math.max(run.slowest, performance.now() - from);
    run.looks += 1;
    return answer;
  };
  let now = BEGINS + Math.floor(chance() * DAY);
  const began = now;
  timed(() => {
    beings.ignite({ room, beat: 0, feet: standsIn(room), by: 'who' }, now);
  });
  const moves = player === 'walks' || player === 'runs';
  const stride = 1000 / (player === 'runs' ? RUN_SPEED : WALK_SPEED);
  let moved = now;
  while (run.killed === null && now < began + days * DAY) {
    const next = timed(() => beings.tick(now));
    if (next === null) break;
    // A player on the move does so only while hunted: the chase is what is timed.
    if (moves && run.doused !== null) {
      now = Math.max(now + 100, Math.min(next, moved + stride));
      if (now >= moved + stride) {
        const on = strolled(at, was, chance());
        [was, at] = [at, on];
        moved = now;
        beings.whereabouts('who', standsIn(at), now);
      }
    } else {
      now = Math.max(now + 1, next);
      moved = now;
    }
  }
  const minutes = (ms: number | null, since: number) =>
    ms === null ? null : (ms - since) / 60_000;
  return {
    ...run,
    killed: minutes(run.killed, run.doused ?? began),
    doused: minutes(run.doused, began),
  };
}

const middle = (numbers: readonly number[]): string => {
  const sorted = numbers.toSorted((a, b) => a - b);
  const at = sorted[Math.floor(sorted.length / 2)];
  const last = sorted.at(-1);
  return at === undefined || last === undefined
    ? '—'
    : `${at.toFixed(1)} (${last.toFixed(0)})`;
};

const known = (numbers: ReadonlyArray<number | null>): number[] =>
  numbers.filter((number) => number !== null);

const [each, days] = [Number(values.each), Number(values.days)];
const isPlayer = (name: string): name is Player =>
  PLAYERS.some((player) => player === name);

const senses = await sensed(showerIn, SHOWER_FLOOR);
console.log('median (most); minutes of the world, milliseconds of the machine');
for (const player of values.as.split(',').filter(isPlayer)) {
  for (const floor of values.floors.split(',').map(Number)) {
    const runs = Array.from({ length: each }, (_, seed) =>
      ran(senses, floor, player, seed * 7919 + floor, days),
    );
    const doused = known(runs.map((run) => run.doused));
    const killed = known(runs.map((run) => run.killed));
    console.log(
      `floor ${floor}, ${player}:`,
      `jumps ${middle(runs.map((run) => run.jumps))},`,
      `to water ${middle(doused)} min,`,
      `then jumps ${middle(runs.map((run) => run.hops))},`,
      `to the kill ${middle(killed)} min;`,
      `not doused ${each - doused.length}, not killed ${each - killed.length} of ${each};`,
      `slowest look ${middle(runs.map((run) => run.slowest))} ms`,
    );
  }
}
