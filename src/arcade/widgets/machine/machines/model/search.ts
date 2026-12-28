import type { CanDispose } from '@/kernel/shared/typings';

import type { Answer, Ask, Order, Sought } from '../../asks';
import type { Known } from '../../holding';

/** The critic who looks for games, one at a time, and what waits for it. */
export type Search = CanDispose & {
  /** Has the game of a machine somebody stands before looked for. */
  ask: (sought: Sought) => void;
  /**
   * Has those `around` looked for, the first of them first, and before any
   * other; one no longer among them is put aside until it is again.
   */
  seek: (around: readonly Sought[]) => void;
};

type SearchOn = {
  /** A critic, in a worker of its own. */
  summon: () => Worker;
  found: (key: string, found: Known) => void;
};

/** What a critic says of a machine; `found` is null where it has kept nothing. */
type Heard = Extract<Answer, { found: unknown }>;

export function searchOn({ summon, found }: SearchOn): Search {
  /** All that anybody has asked for: null once it has been found. */
  const asked = new Map<string, Sought | null>();
  /** What was asked for by itself and has yet to be found, the last of it last. */
  const own = new Set<string>();
  let around: readonly string[] = [];
  let critic: Worker | null = null;
  let clerk: Worker | null = null;

  const hire = (hear: (heard: Heard) => void): Worker => {
    const worker = summon();
    worker.addEventListener('message', ({ data }: MessageEvent<Answer>) => {
      if ('failed' in data) throw new Error(data.failed);
      hear(data);
    });
    return worker;
  };
  const learn = (key: string, known: Known): void => {
    asked.set(key, null);
    own.delete(key);
    found(key, known);
  };
  const criticise = (told: Sought | Order): void => {
    critic ??= hire(({ key, found: known }) => {
      if (known !== null) learn(key, known);
    });
    critic.postMessage(told, []);
  };
  /** Asks whoever reads what earlier visits found: a second critic, who never searches, for this not to wait for a search. */
  const recall = (key: string): void => {
    clerk ??= hire(({ key: of, found: known }) => {
      const sought = asked.get(of) ?? null;
      if (known !== null) learn(of, known);
      else if (sought !== null) criticise(sought);
    });
    const ask: Ask = { key, ask: 'recall' };
    clerk.postMessage(ask, []);
  };
  const begin = (sought: Sought): void => {
    const { key } = sought;
    if (asked.has(key)) return;
    asked.set(key, sought);
    recall(key);
  };
  const order = (): void => {
    // What was asked last is what somebody stands before.
    criticise({ order: [...around, ...[...own].toReversed()] });
  };

  return {
    ask: (sought) => {
      const { key } = sought;
      if (own.has(key) || asked.get(key) === null) return;
      own.add(key);
      begin(sought);
      order();
    },
    seek: (all) => {
      around = all.map(({ key }) => key);
      for (const sought of all) begin(sought);
      order();
    },
    dispose: () => {
      critic?.terminate();
      clerk?.terminate();
    },
  };
}
