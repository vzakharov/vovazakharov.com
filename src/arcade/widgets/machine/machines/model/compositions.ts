import type { CanDispose } from '@/kernel/shared/typings';

import type { Commission, Composition, SoundAsk } from '../../asks';
import type { ComposerOf } from '../../holding';

/** Sounds of machines from a composer in a worker. */
type Compositions = CanDispose & { composerOf: ComposerOf };

export function compositionsBy(summon: () => Worker): Compositions {
  let composer: Worker | null = null;
  const awaited = new Map<number, (composition: Composition) => void>();
  let asks = 0;

  const summoned = (): Worker => {
    const worker = summon();
    worker.addEventListener(
      'message',
      ({ data }: MessageEvent<Composition>) => {
        if ('failed' in data) throw new Error(data.failed);
        const { answers } = data;
        awaited.get(answers)?.(data);
        awaited.delete(answers);
      },
    );
    return worker;
  };
  /** Asks at its first step, and yields until `partOf` finds the answer. */
  function* asked<T>(
    commission: Commission,
    partOf: (composition: Composition) => T | null,
  ): Generator<'waits', T> {
    asks += 1;
    const answer: { part: T | null } = { part: null };
    awaited.set(asks, (composition) => {
      answer.part = partOf(composition);
    });
    composer ??= summoned();
    const ask: SoundAsk = { ...commission, ask: asks };
    composer.postMessage(ask, []);
    let { part } = answer;
    while (part === null) {
      yield 'waits';
      ({ part } = answer);
    }
    return part;
  }

  return {
    composerOf: (text, act, title) => {
      const of = { text, act, title };
      return {
        score: (sampleRate) =>
          asked({ of, sampleRate, wants: 'score' }, (composition) =>
            'score' in composition ? composition.score : null,
          ),
        call: (wants, sampleRate) =>
          asked({ of, sampleRate, wants }, (composition) =>
            'call' in composition ? composition.call : null,
          ),
      };
    },
    dispose: () => {
      composer?.terminate();
    },
  };
}
