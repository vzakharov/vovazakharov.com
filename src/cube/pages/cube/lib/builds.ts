import type { WithKey } from '@/kernel/shared/typings';

/** A build under way or over, `done` once it is shown or dropped. */
type Build = WithKey & { done: Promise<void> };

/**
 * Builds things by key: `make` answers with what puts the thing made in place
 * of the one shown. A key asked for twice running is built once, and `onError`
 * told once if that fails.
 *
 * A build that ends after a later one is shown is dropped: shown, it would stay,
 * since the later key counts as built. One that ends while later ones are under
 * way is shown, or somebody asking faster than things are built would see none.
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
