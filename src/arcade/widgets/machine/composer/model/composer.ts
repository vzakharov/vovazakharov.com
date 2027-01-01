import { asError } from '@/kernel/shared/lib/error-class';

import { rollsOf } from '@/arcade/shared/rolls';
import { everyAct, gameSurelySaid } from '@/arcade/entities/game';
import { type Composed, composedOf } from '@/arcade/features/sound';

import type { Composition, SoundAsk, Sounded } from '../../asks';
import { stashOf } from '../../stash';

/** How many acts keep their tunes and what has been played of them at hand. */
const KEPT = 12;

function soundsOf({ text, act, title }: Sounded): Composed {
  const { number, designs } = gameSurelySaid(text);
  const { design } = everyAct(designs)[act] ?? {};
  if (design === undefined) throw new Error(`Says no such act: ${text}`);
  const rolls = rollsOf(number).under('sound');
  return composedOf({ design, rolls, name: title });
}

/** Composes what machines sound like, for as long as it is asked to. */
export function composerOf(): (ask: SoundAsk) => Composition {
  const kept = stashOf<Composed>(KEPT);

  return (asked) => {
    const { ask: answers, of, sampleRate, wants } = asked;
    const key = `${String(of.act)} ${of.text}`;
    try {
      const sounds = kept.get(key) ?? soundsOf(of);
      kept.put(key, sounds);
      return wants === 'score'
        ? { answers, score: sounds.score(sampleRate) }
        : { answers, call: sounds.call(wants, sampleRate) };
    } catch (error) {
      // A throw in a worker reaches no listener of the page's, so it is posted.
      return { answers, failed: asError(error).message };
    }
  };
}
