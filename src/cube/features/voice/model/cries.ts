import { reliefFor, screamFor, SCREAMS } from './scream';
import { uttering } from './utter';
import { mannequinVoice } from './voice';

/** Everything a mannequin on fire has to say, in its own voice, made at `rate`. */
export const mannequinCries = (rate: number) => ({
  screams: SCREAMS,
  scream: (seed: number, which: number) =>
    uttering(screamFor(seed, which), mannequinVoice(seed), rate),
  relief: (seed: number) =>
    uttering(reliefFor(seed), mannequinVoice(seed), rate),
});
