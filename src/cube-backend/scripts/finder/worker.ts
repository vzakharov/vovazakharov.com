/** The finder's worker: answers what it is `Asked` with `Word`s, the last of them what it found or a failure. */
import { asError } from '@/kernel/shared/lib/error-class';

import { SHOWER_FLOOR, showerIn } from '@/cube/features/happenings';

import { sensed } from '@/cube-backend/features/beings';

import type { Asked, Word } from './protocol';
import { searched } from './search';

const reply = (word: Word): void => {
  postMessage(word);
};

addEventListener('message', ({ data }: MessageEvent<Asked>) => {
  const { passed, lastsMs } = data;
  const until = Date.now() + lastsMs;
  try {
    const found = searched({
      senses: sensed(showerIn, SHOWER_FLOOR),
      passed: new Set(passed),
      until,
      tell: (looked) => {
        reply({ looked });
      },
    });
    reply({ found });
  } catch (error) {
    // Posted, so that the page can say what broke.
    reply({ failed: asError(error).message });
  }
});
