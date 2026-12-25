import type { Rolls } from '@/arcade/shared/rolls';
import type { Stepped } from '@/arcade/shared/steps';

import type { Design, WithHeat } from '../../design';
import { compile, type Genome } from '../../grammar';
import { judge, NOVICES, type Verdict } from './judge';

/** A game with its difficulty set, and what the critic made of it. */
export type Tuned = WithHeat & { verdict: Verdict };

/** The hardest a game is made, and the easiest. */
const HOTTEST = 2.2;
const COOLEST = 0.35;

/** How many difficulties are tried after the first. */
const TRIES = 3;

/** How far from a beginner's winning half the time, 0 being on it; 2 and up is no game. */
const missOf = ({ fault, novices }: Verdict): number =>
  fault === null ? Math.abs((novices * 2) / NOVICES - 1) : 2;

/** Whether what is wrong with a game, or not quite right, is that it is too easy. */
const isMild = ({ fault, novices }: Verdict): boolean =>
  fault === null ? novices * 2 > NOVICES : fault !== 'hopeless';

/**
 * `genome`'s game at the difficulty nearest to a beginner's winning every
 * other round: harder while it is won too easily, easier while it cannot be
 * won. Null where its genes make no game together. `playedAs` is what it is
 * played as, where that is not as it was compiled.
 */
export function* tune(
  genome: Genome,
  rolls: Rolls,
  seed: number,
  playedAs: (design: Design) => Design = (design) => design,
): Stepped<Tuned | null> {
  let best: Tuned | null = null;
  let [cool, hot] = [COOLEST, HOTTEST];
  let heat = 1;
  for (let nth = 0; nth <= TRIES; nth += 1) {
    const design = compile(genome, rolls, heat);
    if (design === null) return best;
    const verdict = yield* judge(playedAs(design), seed);
    if (best === null || missOf(verdict) < missOf(best.verdict)) {
      best = { heat, verdict };
    }
    if (missOf(verdict) <= 0.5) return best;
    if (isMild(verdict)) cool = heat;
    else hot = heat;
    heat = Math.round(Math.sqrt(cool * hot) * 100) / 100;
  }
  return best;
}
