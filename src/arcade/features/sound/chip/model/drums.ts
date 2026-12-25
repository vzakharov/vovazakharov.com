import type { Rolls } from '@/arcade/shared/rolls';

import type { Chip } from './chip';
import type { Row, Track } from './track';

export const HITS = ['kick', 'snare', 'hat', 'tom'] as const;
export type Hit = (typeof HITS)[number];

/** A machine's drums: one track for each hit. */
export type Kit = Record<Hit, Track>;

/** What a hit is made of: where its pitch begins, where it goes by a frame, and how long it dies. */
type Struck = { high: number; drops: number; frames: number; force: number };

/** The clock of a noise, which is heard as how bright it is. */
const SHAKEN: Record<Hit, Struck> = {
  kick: { high: 84, drops: 5, frames: 5, force: 15 },
  snare: { high: 116, drops: 0.6, frames: 8, force: 12 },
  hat: { high: 134, drops: 0, frames: 2, force: 7 },
  tom: { high: 98, drops: 2.2, frames: 7, force: 12 },
};

/** The same of a wave with a pitch, for a board that has no noise. */
const PITCHED: Record<Hit, Struck> = {
  kick: { high: 58, drops: 5, frames: 5, force: 13 },
  snare: { high: 80, drops: 0, frames: 5, force: 9 },
  hat: { high: 104, drops: 0, frames: 1, force: 5 },
  tom: { high: 68, drops: 3, frames: 6, force: 11 },
};

/** The drums of `chip`, by dice. */
export function kitOf({ waves, law }: Chip, rolls: Rolls): Kit {
  const wave = waves.drums;
  const isNoise = wave.shape === 'noise';
  const hitOf = (hit: Hit): Track => {
    const of = rolls.under(hit);
    const { high, drops, frames, force } = (isNoise ? SHAKEN : PITCHED)[hit];
    const tuned = high + 6 * of.share('tuned') - 3;
    // A wire that is only on or off dies by stopping.
    const lasts =
      law === 'bit' ? Math.ceil(frames / 3) : frames + of.whole('longer', 0, 2);
    const colour = isNoise && hit !== 'kick' && of.happens('hums', 0.2) ? 1 : 0;
    return {
      wave,
      rows: Array.from(
        { length: lasts },
        (_, n): Row => ({
          pitch:
            tuned -
            drops * n +
            (!isNoise && hit === 'snare'
              ? 14 * of.share(`shake/${String(n)}`)
              : 0),
          volume: force * (1 - n / lasts) ** 1.2,
          colour,
        }),
      ),
    };
  };
  return {
    kick: hitOf('kick'),
    snare: hitOf('snare'),
    hat: hitOf('hat'),
    tom: hitOf('tom'),
  };
}
