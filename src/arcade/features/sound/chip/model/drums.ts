import type { Rolls } from '@/arcade/shared/rolls';

import type { Chip } from './chip';
import type { Row, Track } from './track';

export const HITS = ['kick', 'snare', 'hat', 'tom'] as const;
export type Hit = (typeof HITS)[number];

/** A machine's drums: one track for each hit. */
export type Kit = Record<Hit, Track>;

/** What a hit is made of: where its pitch begins, where it goes by a frame, and how long it dies. */
type Struck = {
  strikesAt: number;
  sinks: number;
  chipFrames: number;
  punch: number;
};

/** The clock of a noise, which is heard as how bright it is. */
const SHAKEN: Record<Hit, Struck> = {
  kick: { strikesAt: 84, sinks: 5, chipFrames: 5, punch: 15 },
  snare: { strikesAt: 116, sinks: 0.6, chipFrames: 8, punch: 12 },
  hat: { strikesAt: 134, sinks: 0, chipFrames: 2, punch: 7 },
  tom: { strikesAt: 98, sinks: 2.2, chipFrames: 7, punch: 12 },
};

/** The same of a wave with a pitch, for a board that has no noise. */
const PITCHED: Record<Hit, Struck> = {
  kick: { strikesAt: 58, sinks: 5, chipFrames: 5, punch: 13 },
  snare: { strikesAt: 80, sinks: 0, chipFrames: 5, punch: 9 },
  hat: { strikesAt: 104, sinks: 0, chipFrames: 1, punch: 5 },
  tom: { strikesAt: 68, sinks: 3, chipFrames: 6, punch: 11 },
};

/** The drums of `chip`, by dice. */
export function kitOf({ waves, law }: Chip, rolls: Rolls): Kit {
  const wave = waves.drums;
  const isNoise = wave.shape === 'noise';
  const hitOf = (hit: Hit): Track => {
    const of = rolls.under(hit);
    const {
      strikesAt,
      sinks,
      chipFrames: frames,
      punch,
    } = (isNoise ? SHAKEN : PITCHED)[hit];
    const tuned = strikesAt + 6 * of.share('tuned') - 3;
    // A wire that is only on or off dies by stopping.
    const lasts =
      law === 'bit' ? Math.ceil(frames / 3) : frames + of.whole('longer', 0, 2);
    const timbre = isNoise && hit !== 'kick' && of.happens('hums', 0.2) ? 1 : 0;
    return {
      wave,
      rows: Array.from(
        { length: lasts },
        (_, n): Row => ({
          semitone:
            tuned -
            sinks * n +
            (!isNoise && hit === 'snare'
              ? 14 * of.share(`shake/${String(n)}`)
              : 0),
          volumeStep: punch * (1 - n / lasts) ** 1.2,
          timbre,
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
