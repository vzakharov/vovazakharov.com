import { uttering } from '@/sound/shared/speech';

import { screamOf } from '../../scream';
import { mannequinVoice } from '../../speaking';
import { reliefFor } from './relief';

/** Everything a mannequin on fire has to say, in its own voice, made at `rate`. */
export const mannequinCries = (rate: number) => ({
  scream: (seed: number, turn: number) => screamOf(seed, turn, rate),
  relief: (seed: number) =>
    uttering(reliefFor(seed), mannequinVoice(seed), rate),
});
