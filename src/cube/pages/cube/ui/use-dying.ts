import { type RefObject, useCallback, useRef, useState } from 'react';

import type { Readying } from '@/kernel/shared/typings';

import { world } from './use-world';
import type { Dying } from './walk-death';

/** How much of the page a death has: its scene, the dark, or the dark `lifting`; null for none. */
export type Veiling = { dying: Dying | 'lifting' | null };

/**
 * What the page shows of its player's death, null while there is none:
 * `dark` from the first for one who comes back to it, and `lifting` off the
 * place they rise in. `isDyingRef` is for every frame to read; `onTaken`
 * hears of its beginning, to put away what stands in front of it.
 */
export function useDying(onTaken: RefObject<() => void>) {
  const [shown, setShown] = useState<Veiling['dying']>(() =>
    world.death() === null ? null : 'dark',
  );
  const isDyingRef = useRef(shown !== null);

  const setDying = useCallback(
    (next: Dying) => {
      if (!isDyingRef.current) onTaken.current();
      isDyingRef.current = true;
      setShown(next);
    },
    [onTaken],
  );

  /** Lifts the dark, if any, once `scene` has drawn a frame of a player who lives. */
  const lift = useCallback(async ({ ready }: Readying) => {
    await ready();
    if (world.death() !== null) return;
    isDyingRef.current = false;
    setShown((was) => (was === null ? null : 'lifting'));
  }, []);

  return { dying: shown, setDying, lift, isDyingRef };
}
