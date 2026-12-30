import { clamp01, lerp } from '@/scene/shared/lib/ease';

import {
  peakOf,
  type Rated,
  type Rendering,
  type Sampled,
} from '@/sound/shared/signal';

import { heavingAt, steered } from '@/cube/features/voice';

/** The loudest a cry of theirs is, as every drawing's. */
const LOUDEST = 0.55;

/** Seconds between two looks at how hard it heaves. */
const LOOKS_EVERY = 0.01;

/**
 * The music of a tune by somebody who has no room to
 * get it going: with every heave of the cry of `seed` it starts from the top,
 * comes up to speed and to pitch as that strains, and runs down with it, as a
 * record does under a hand.
 */
export function stumbling(
  { samples: tune, rate: made }: Sampled & Rated,
  seed: number,
  seconds: number,
  rate: number,
): Rendering {
  const step = made / rate;
  const level = LOUDEST / Math.max(1e-6, peakOf(tune));
  let looked = -Infinity;
  let heave = -1;
  let effort = 0;
  let wanted = 0;
  let at = 0;
  const steer = (t: number, tick: number): void => {
    if (t - looked >= LOOKS_EVERY) {
      looked = t;
      const heaving = heavingAt(seed, seconds, t);
      wanted = heaving === null ? 0 : 1 - (1 - heaving.strained) ** 3;
      if (heaving !== null && heaving.heave !== heave) {
        ({ heave } = heaving);
        at = 0;
        effort = 0;
      }
    }
    effort += (wanted - effort) * clamp01(tick / (2 * LOOKS_EVERY));
    // Nothing is cut off at the end of it, however it is heaving.
    if (seconds - t < 0.03) wanted = 0;
  };
  return steered(seconds, rate, steer, () => {
    const whole = Math.floor(at);
    const sample = lerp(tune[whole] ?? 0, tune[whole + 1] ?? 0, at - whole);
    at += step * effort;
    return level * effort * sample;
  });
}
