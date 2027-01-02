import type { Named } from '@/kernel/shared/typings';

/** The one-shot cues the sound bench listens to, each as it is mixed for a whole body. */
import { GROUNDS, LADDERS, type Underfoot } from '@/cube/shared/lib/acoustics';
import { CREATURES } from '@/cube/features/creatures';
import {
  samplesOf,
  type SoundCue,
  tapRunning,
  voicedOf,
  whole,
} from '@/cube/features/sound';
import { lineFor, utter, voiceOf } from '@/cube/features/voice';
import { cryTaken } from '@/cube/pages/cube/index.node-safe';

const RATE = 48_000;
/** The rate voices are made at. */
const VOICE_RATE = 32_000;

export type Sampled = { samples: Float32Array };

type Take = Named & Sampled & { takenAt: number };

/** Each cue by a name, and the floor it is taken on where that is not tile. */
const CUES: ReadonlyArray<readonly [string, SoundCue, Underfoot?]> = [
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
  ...[0.6, 1].map(
    (strength) =>
      [
        `slip-${String(strength)}`,
        { kind: 'slip', strength },
        'sleepers',
      ] as const,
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
  ...([...GROUNDS, 'gravel', 'sleepers', 'puddle'] as const).flatMap(
    (footing) =>
      [0.4, 1].map(
        (strength) =>
          [
            `step-${footing}-${String(strength)}`,
            { kind: 'step', strength, footing },
          ] as const,
      ),
  ),
];

/** The cries of a drawing nobody knows, and of each creature shut in its own, each a little longer than the last. */
const cries = (): Take[] =>
  [null, ...CREATURES].flatMap((creature) =>
    Array.from({ length: creature === null ? 6 : 3 }, (_, nth) => {
      const cry = cryTaken(creature, nth + 1);
      const { samples } = whole(cry(nth, 2.5 + nth, VOICE_RATE));
      return {
        name: `cry-${creature === null ? '' : `${creature.name}-`}${String(nth + 1)}`,
        samples,
        takenAt: VOICE_RATE,
      };
    }),
  );

/** A tap filling a basin, and the basin a mug. */
function tap(): Take {
  const running = { brims: 21, over: 27, shuts: 53, still: 57 };
  const { samples } = whole(tapRunning(running, 1, VOICE_RATE));
  return { name: 'tap', samples, takenAt: VOICE_RATE };
}

/** Every cue at its mix level, three seeds each, the waking groan, the tap and the cries. */
export function cueTakes(): Take[] {
  const cues = CUES.flatMap(([name, cue, footing = 'tile']) =>
    [1, 2, 3].map((seed) => {
      const { loudness } = voicedOf(cue, 1);
      return {
        name: `${name}-${String(seed)}`,
        samples: samplesOf(cue, footing, seed, RATE).map(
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
  return [...cues, ...groans, tap(), ...cries()];
}
