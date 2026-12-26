import type { WithKey } from '@/kernel/shared/typings';

import type { Stepped } from '@/arcade/shared/steps';

/** Milliseconds of work between two looks at what is wanted. */
const STRETCH = 40;

export type Desk<Work extends WithKey> = {
  take: (work: Work) => void;
  /** Says what is wanted, the first of it first; the rest stays where it was left. */
  order: (keys: readonly string[]) => void;
};

type DeskOf<Work, Done> = {
  /** How `Work` is done, in steps. */
  begun: (work: Work) => Stepped<Done>;
  done: (what: Done) => void;
  /** Has `next` called once whoever has something to say has been heard. */
  later?: (next: () => void) => void;
};

/**
 * Where one does what many ask for, one thing at a time: always the first of
 * what is wanted, so that something nearer puts aside what is under way, which
 * goes on later from there.
 */
export function deskOf<Work extends WithKey, Done>({
  begun,
  done,
  later = (next) => {
    setTimeout(next, 0);
  },
}: DeskOf<Work, Done>): Desk<Work> {
  const underWay = new Map<string, Stepped<Done>>();
  let wanted: readonly string[] = [];
  let isAtWork = false;

  const goOn = (): void => {
    const key = wanted.find((one) => underWay.has(one));
    const work = key === undefined ? undefined : underWay.get(key);
    isAtWork = work !== undefined;
    if (key === undefined || work === undefined) return;
    const until = performance.now() + STRETCH;
    let step = work.next();
    while (step.done !== true && performance.now() < until) step = work.next();
    if (step.done === true) {
      underWay.delete(key);
      done(step.value);
    }
    later(goOn);
  };
  const wake = (): void => {
    if (isAtWork) return;
    isAtWork = true;
    later(goOn);
  };

  return {
    take: (work) => {
      underWay.set(work.key, begun(work));
      wake();
    },
    order: (keys) => {
      wanted = keys;
      wake();
    },
  };
}
