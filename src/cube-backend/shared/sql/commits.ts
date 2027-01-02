import type { WithDb } from './with-db';

export type WithAfter = {
  /** Has `effect` wait for the transaction under way to hold. */
  after: (effect: () => void) => void;
};

export type WithCommit = {
  /** Runs `work` whole or not at all, then what it left to be done after. */
  commit: <Answer>(work: () => Answer) => Answer;
};

export type Commits = WithAfter & WithCommit;

/** The transactions of `db`, each telling of what it changed only once it has held. */
export function commitsIn({ db }: WithDb): Commits {
  /** What waits for the transaction under way; null outside of one. */
  let afterwards: Array<() => void> | null = null;
  return {
    commit: (work) => {
      const waiting: Array<() => void> = [];
      afterwards = waiting;
      let answer: ReturnType<typeof work>;
      try {
        answer = db.transaction(work);
      } finally {
        afterwards = null;
      }
      for (const effect of waiting) effect();
      return answer;
    },
    after: (effect) => {
      if (afterwards === null)
        throw new Error('The world changes only inside a transaction');
      afterwards.push(effect);
    },
  };
}
