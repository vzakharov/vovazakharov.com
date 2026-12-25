import type { Design, Standing } from '@/arcade/entities/game';

import type { Rig } from '../../rig';
import type { Stepped } from '../../steps';
import { conduct, type Voice } from './conduct';
import type { Deck } from './deck';

/** Milliseconds of a frame that go into a rig somebody waits for. */
const SPENT = 5;

/**
 * The voice on `deck` of a machine that holds `design`, whose rig may still be
 * in the `making`: what is left of it is made a little at every `follow`, and
 * nothing sounds before it is.
 */
export function awaited(
  making: Stepped<Rig>,
  deck: Deck,
  design: Design,
): Voice {
  const madeOn = (): Voice | null => {
    const step = making.next();
    return step.done === true ? conduct(step.value, deck, design) : null;
  };
  let voice = madeOn();
  let first: Standing | null = null;
  let isStopped = false;

  return {
    hear: (what, kind) => {
      voice?.hear(what, kind);
    },
    follow: (standing) => {
      if (isStopped) return;
      if (voice === null) {
        first ??= standing;
        const until = performance.now() + SPENT;
        while (voice === null && performance.now() < until) voice = madeOn();
        // It begins as the game did, however far that has got by now.
        voice?.follow(first);
      }
      voice?.follow(standing);
    },
    stop: () => {
      if (isStopped) return;
      isStopped = true;
      (voice ?? deck).stop();
    },
  };
}
