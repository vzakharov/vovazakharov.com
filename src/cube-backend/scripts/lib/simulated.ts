/** What every simulated hunt is run with: when it begins, who walks where, and what is said of it. */
import type { Location } from '@/cube/shared/backend-protocol';
import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import {
  maze,
  mazeDoored,
  opens,
  planted,
  type Room,
  roomKey,
  stepped,
  STEPS,
} from '@/cube/entities/world';
import { SHOWER_FLOOR, showerIn } from '@/cube/features/happenings';

import { sensed } from '@/cube-backend/features/beings';

export const DAY = 86_400_000;
export const BEGINS = Date.UTC(2026, 11, 23);
/** Milliseconds between two words of a page on the move. */
export const TOLD_MS = 100;

export const senses = sensed(showerIn, SHOWER_FLOOR);
const walls = mazeDoored(maze(planted.seed));

export const said = (line: string): void => {
  process.stdout.write(`${line}\n`);
};

export const idle = (): void => undefined;

export const standsIn = (room: Room): Location => ({
  room: roomKey(room),
  u: 0.5,
  v: 0.5,
  eyeAbove: EYE_HEIGHT,
  scale: 1,
  yaw: 0,
});

/** Where one who walks from the middle of `from` to that of `to`, a room next to it, is at `share` of the way. */
export function between(from: Room, to: Room, share: number): Location {
  const isOver = share >= 0.5;
  const along = isOver ? share - 1 : share;
  return {
    ...standsIn(isOver ? to : from),
    u: 0.5 + along * Number(to.x - from.x),
    v: 0.5 + along * Number(to.y - from.y),
  };
}

/** The next room of a player who keeps walking, seldom back the way they came. */
export function strolled(room: Room, was: Room | null, chance: number): Room {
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
export function chances(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2 ** 31;
    return state / 2 ** 31;
  };
}

/** A room of `floor` by two of `chance`'s rolls. */
export function anyRoom(floor: number, chance: () => number): Room {
  const across = Math.min(2 ** (floor - 1), 2 ** 52);
  const pick = () => BigInt(Math.floor(chance() * across));
  return { n: floor, x: pick(), y: pick() };
}

/** What came of a hunt: when it stood by its quarry and killed them, in milliseconds since the epoch, and the milliseconds of its slowest look. */
export type Hunted = {
  stoodBy: number | null;
  killed: number | null;
  slowest: number;
};

/** The middle one of `numbers`, and the greatest in brackets. */
export const middle = (numbers: readonly number[]): string => {
  const sorted = numbers.toSorted((a, b) => a - b);
  const at = sorted[Math.floor(sorted.length / 2)];
  const most = sorted.at(-1);
  return at === undefined || most === undefined
    ? '—'
    : `${at.toFixed(1)} (${most.toFixed(0)})`;
};
