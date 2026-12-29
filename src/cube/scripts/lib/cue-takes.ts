import type { Named } from '@/kernel/shared/typings';

/** The one-shot cues the sound bench listens to, each as it is mixed for a whole body. */
import { GROUNDS, LADDERS } from '@/cube/shared/lib/acoustics';
import { samplesOf, type SoundCue, voicedOf } from '@/cube/features/sound';
import { lineFor, undecided, utter, voiceOf } from '@/cube/features/voice';

const RATE = 48_000;
/** The rate voices are made at. */
const VOICE_RATE = 32_000;

export type Sampled = { samples: Float32Array };

type Take = Named & Sampled & { takenAt: number };

const CUES: ReadonlyArray<readonly [string, SoundCue]> = [
  ['pill', { kind: 'pill' }],
  ['swallow', { kind: 'swallow' }],
  ...LADDERS.flatMap((ladder) =>
    (['hand', 'foot'] as const).map(
      (limb) =>
        [`rung-${ladder}-${limb}`, { kind: 'rung', limb, ladder }] as const,
    ),
  ),
  ...[0.15, 0.5, 1].map(
    (strength) =>
      [`splash-${String(strength)}`, { kind: 'splash', strength }] as const,
  ),
  ['matchbox', { kind: 'matchbox' }],
  ['match-found', { kind: 'match-found' }],
  ['cap', { kind: 'cap' }],
  ['sheet', { kind: 'sheet' }],
  ['strike-fails', { kind: 'strike', catches: false }],
  ['strike-catches', { kind: 'strike', catches: true }],
  ['blow-out', { kind: 'blow-out' }],
  ['gift', { kind: 'gift' }],
  ['kill', { kind: 'kill' }],
  ...GROUNDS.flatMap((footing) =>
    [0.4, 1].map(
      (strength) =>
        [
          `step-${footing}-${String(strength)}`,
          { kind: 'step', strength, footing },
        ] as const,
    ),
  ),
];

/** A drawing's cries, each a little longer than the last. */
const cries = (): Take[] =>
  Array.from({ length: 6 }, (_, nth) => {
    const { samples, render } = undecided(nth, 2.5 + nth, VOICE_RATE);
    render(Number.POSITIVE_INFINITY);
    return { name: `cry-${String(nth + 1)}`, samples, takenAt: VOICE_RATE };
  });

/** Every new cue at its mix level, three seeds each, the waking groan and the cries. */
export function cueTakes(): Take[] {
  const cues = CUES.flatMap(([name, cue]) =>
    [1, 2, 3].map((seed) => {
      const { loudness } = voicedOf(cue, 1);
      return {
        name: `${name}-${String(seed)}`,
        samples: samplesOf(cue, 'tile', seed, RATE).map(
          (sample) => loudness * sample,
        ),
        takenAt: RATE,
      };
    }),
  );
  const groans = [1, 2, 3].map((grain) => ({
    name: `waking-${String(grain)}`,
    samples: utter(
      lineFor('waking', 1, grain),
      voiceOf('visitor', 1),
      VOICE_RATE,
    ),
    takenAt: VOICE_RATE,
  }));
  return [...cues, ...groans, ...cries()];
}
