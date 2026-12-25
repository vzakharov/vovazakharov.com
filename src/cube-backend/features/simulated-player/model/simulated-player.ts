/** One who plays without a hand on the keys: where they begin, where they walk, and by what chance. */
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

/** Milliseconds between two words of a page on the move. */
export const TOLD_MS = 100;

const walls = mazeDoored(maze(planted.seed));

export const standsIn = (room: Room): Location => ({
  room: roomKey(room),
  u: 0.5,
  v: 0.5,
  eyeAbove: EYE_HEIGHT,
  scale: 1,
  yaw: 0,
});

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
