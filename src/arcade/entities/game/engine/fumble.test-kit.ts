import { chanceAt } from '@/arcade/shared/chance';

import { type Game, STICKS, TELL_NOBODY, tick, type World } from './index';

/** Plays `ticks` ticks of `world` by a hand that `seed` moves. */
export function fumble(
  game: Game,
  world: World,
  ticks: number,
  seed: number,
): void {
  let throws = 0;
  const chance = (): number => {
    throws += 1;
    return chanceAt(seed, throws);
  };
  let held = 0;
  for (let n = 0; n < ticks; n += 1) {
    if (n % 8 === 0) {
      held =
        (STICKS[Math.floor(chance() * STICKS.length)] ?? 0) |
        (chance() < 0.3 ? 16 : 0);
    }
    tick(game, world, held, TELL_NOBODY);
  }
}
