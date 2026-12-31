import type { Stamped } from '@/kernel/shared/typings';

import type { RatedSamples } from '@/sound/shared/signal';
import { endless, type Moment } from '@/sound/shared/speech';

import { type Sounded, TALK } from '@/cube/shared/backend-protocol';

import { PLAIN_THROAT, SAID_AT, STILL_MOUTH } from '../../listening';
import { pacing } from './pacing';
import { unpackedMouth } from './packing';

/**
 * Some of what somebody says, and when it is to be sounded, in seconds of the
 * listener's clock: over the end of what came before it.
 */
export type Said = RatedSamples & Stamped;

/** What says somebody's talk in the cube's voice, on the page of whoever hears them. */
export type Saying = {
  /** The next of it as it comes at `now`, in seconds of the listener's clock; null where it is to be left out. */
  say: (sounded: Sounded, now: number) => Said | null;
  /** The key is let go. */
  end: () => void;
};

/**
 * How many samples one stretch and the next share, the one going out as the
 * other comes in: so a stretch that nothing follows dies away.
 */
const SHARED = SAID_AT / 200;

/** How long a frame lasts, in seconds and in samples. */
const FRAME = 1 / TALK.frames;
const FRAME_SAMPLES = SAID_AT / TALK.frames;

const isStill = ({ voicing, hiss }: Moment): boolean =>
  voicing === 0 && hiss === 0;

/** `seed` is what the chance in the voice is rolled from, the same for everybody who hears it. */
export function saying(seed: number): Saying {
  const mouth = endless({ ...PLAIN_THROAT, seed }, SAID_AT, 'talk');
  const pace = pacing();
  let last: Moment = STILL_MOUTH;
  /** The last samples said, at their full level. */
  let tail = new Float32Array(SHARED);

  return {
    say: ({ at, mouth: text }, now) => {
      const moments = unpackedMouth(text);
      const due = pace.due(
        {
          at: at * FRAME,
          seconds: moments.length * FRAME,
          isSilent: moments.every((moment) => isStill(moment)),
        },
        now,
      );
      if (due === null) return null;
      const samples = new Float32Array(SHARED + moments.length * FRAME_SAMPLES);
      samples.set(tail);
      for (const [i, moment] of moments.entries()) {
        samples.set(
          mouth({
            from: last,
            to: moment,
            at: (at + i) * FRAME,
            seconds: FRAME,
          }),
          SHARED + i * FRAME_SAMPLES,
        );
        last = moment;
      }
      tail = samples.slice(-SHARED);
      for (let n = 0; n < SHARED; n += 1) {
        const share = n / SHARED;
        const end = samples.length - SHARED + n;
        samples[n] = (samples[n] ?? 0) * share;
        samples[end] = (samples[end] ?? 0) * (1 - share);
      }
      return { samples, rate: SAID_AT, at: due - SHARED / SAID_AT };
    },
    end: () => {
      pace.end();
    },
  };
}
