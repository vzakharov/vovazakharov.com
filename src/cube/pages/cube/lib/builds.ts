import type { WithKey } from '@/kernel/shared/typings';

/** A build under way or over, `done` once it is shown or found late. */
type Build = WithKey & { done: Promise<void> };

/**
 * Builds what is asked for by its key, each build taking its own time: `make`
 * answers with what puts the thing made in place of the one shown. A key asked
 * for twice running is built once, and `onError` told once if that fails.
 *
 * A build that ends after a later one is shown is never shown itself: the later
 * key counts as built, so nothing would put it back. One ending before the
 * later ones is shown, though no longer the last asked for, or somebody asking
 * faster than things are built would be shown none.
 */
export function createBuilds<Target>(
  make: (target: Target, key: string) => Promise<() => void>,
  onError: (error: Error) => void,
): (target: Target, key: string) => Build {
  let last: Build | null = null;
  let begun = 0;
  let shown = 0;

  const run = async (
    target: Target,
    key: string,
    turn: number,
  ): Promise<void> => {
    const show = await make(target, key);
    if (turn < shown) return;
    shown = turn;
    show();
  };

  return (target, key) => {
    if (last?.key !== key) {
      begun += 1;
      const done = run(target, key, begun);
      done.catch(onError);
      last = { key, done };
    }
    return last;
  };
}
