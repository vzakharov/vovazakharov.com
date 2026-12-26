import { uttering } from '@/sound/shared/speech';

import { screamOf } from './howl';
import { reliefFor } from './relief';
import { mannequinVoice } from './voice';

/** Everything a mannequin on fire has to say, in its own voice, made at `rate`. */
export const mannequinCries = (rate: number) => ({
  scream: (seed: number, turn: number) => screamOf(seed, turn, rate),
  relief: (seed: number) =>
    uttering(reliefFor(seed), mannequinVoice(seed), rate),
});
