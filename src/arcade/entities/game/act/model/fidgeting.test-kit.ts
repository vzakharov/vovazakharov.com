import { chanceAt } from '@/arcade/shared/chance';

/** Somebody who presses whatever comes to hand, a new thing about four times a second: what they hold at each tick. */
export const fidgeting =
  (seed: number) =>
  (tick: number): number =>
    Math.floor(chanceAt(seed, Math.floor(tick / 7)) * 32);
