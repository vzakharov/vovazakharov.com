import type { CanDispose } from '@/kernel/shared/typings';

import type { Answer, Ask } from '../../asks';
import type { Known } from '../../holding';

/** The critics who look for games, and what is waiting for them. */
export type Search = CanDispose & {
  /** Asks, unless it has been already. */
  ask: (ask: Ask) => void;
  /** Says which asks go first; the rest wait until none of them is left. */
  prefer: (keys: readonly string[]) => void;
};

type SearchOn = {
  /** A critic, in a worker of its own. */
  summon: () => Worker;
  /** How many of them there are at most. */
  crew: number;
  found: (key: string, found: Known) => void;
};

type Critic = { worker: Worker; isBusy: boolean };

export function searchOn({ summon, crew, found }: SearchOn): Search {
  const waiting = new Map<string, Ask>();
  const asked = new Set<string>();
  const critics: Critic[] = [];
  let first: readonly string[] = [];

  const next = (): Ask | undefined => {
    const wanted = first.find((key) => waiting.has(key));
    // What was asked last is what somebody stands before.
    return wanted === undefined
      ? [...waiting.values()].at(-1)
      : waiting.get(wanted);
  };
  const hire = (): Critic => {
    const critic = { worker: summon(), isBusy: false };
    critic.worker.addEventListener(
      'message',
      ({ data }: MessageEvent<Answer>) => {
        critic.isBusy = false;
        send();
        if ('failed' in data) throw new Error(data.failed);
        found(data.key, data.found);
      },
    );
    critics.push(critic);
    return critic;
  };
  function send(): void {
    while (waiting.size > 0) {
      const idle =
        critics.find(({ isBusy }) => !isBusy) ??
        (critics.length < crew ? hire() : undefined);
      const ask = next();
      if (idle === undefined || ask === undefined) return;
      waiting.delete(ask.key);
      idle.isBusy = true;
      idle.worker.postMessage(ask, []);
    }
  }

  return {
    ask: (ask) => {
      if (asked.has(ask.key)) return;
      asked.add(ask.key);
      waiting.set(ask.key, ask);
      send();
    },
    prefer: (keys) => {
      first = keys;
    },
    dispose: () => {
      waiting.clear();
      for (const { worker } of critics) worker.terminate();
    },
  };
}
