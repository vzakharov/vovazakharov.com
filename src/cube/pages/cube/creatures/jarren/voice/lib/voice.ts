import type { Timbre, Tuned } from '@/sound/shared/speech';

import { spoken, valley } from '@/cube/features/voice';

import { talker } from '../../../aloud';

/** High, bright and bored, a small head close to the ear. */
const HER_VOICE: Timbre = {
  source: 'throat',
  hertz: 215,
  tract: 1.17,
  tempo: 1.05,
  airy: 0.22,
  lilt: 1,
  unsteady: 0.45,
  creaky: true,
};
const SEED = 7;

/** How a thing she says sounds, and what goes with that. */
export const { spokenBy, mouthAt, talkHeard } = talker<Tuned>(
  ({ text, tune }) => `${tune}/${text}`,
  ({ text, tune }) => ({
    uttered: spoken(text, 1, { tune, accent: valley }),
    voice: { ...HER_VOICE, seed: SEED },
  }),
);
