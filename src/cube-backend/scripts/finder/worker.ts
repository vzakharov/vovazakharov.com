/** The finder's worker: answers each `Asked` with `Word`s, the last of them a room, null or a failure. */
import { asError } from '@/kernel/shared/lib/error-class';

import { SHOWER_FLOOR, showerIn } from '@/cube/features/happenings';

import { sensed } from '@/cube-backend/features/beings';

import type { Asked, Word } from './protocol';
import { searched } from './search';

const reply = (word: Word): void => {
  postMessage(word);
};

async function answer({ passed, lastsMs }: Asked): Promise<void> {
  const until = Date.now() + lastsMs;
  const found = await searched({
    senses: await sensed(showerIn, SHOWER_FLOOR),
    passed,
    until,
    tell: (looked) => {
      reply({ looked });
    },
  });
  reply({ found });
}

addEventListener('message', (event: MessageEvent<Asked>) => {
  // A rejection in a worker reaches no listener of the page's, so it is posted.
  answer(event.data).catch((error: unknown) => {
    reply({ failed: asError(error).message });
  });
});
