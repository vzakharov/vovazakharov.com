import { type RefObject, useCallback, useRef, useState } from 'react';

import type { Readying } from '@/kernel/shared/typings';

import { world } from '@/cube/widgets/session';

import { isScripted } from '../../../start';
import type { Dying } from '../../reach';

/**
 * What is over the page: `loading`, the dark before a walk's rooms and all who
 * are in them are drawn, and `clearing`, that dark coming off; a death, its
 * scene or its dark, `rising`, that dark while the walk after it loads, and
 * `lifting`, its dark coming off. Null for nothing.
 */
export type Veiling = {
  veiled: Dying | 'loading' | 'clearing' | 'rising' | 'lifting' | null;
};

const COMING_OFF = {
  loading: 'clearing',
  dark: 'lifting',
  seen: 'lifting',
  rising: 'lifting',
} as const;

/** Whether nothing is over the page to stay: it is bare, or its dark is coming off. */
export const isOff = (
  veiled: Veiling['veiled'],
): veiled is 'clearing' | 'lifting' | null =>
  veiled === null || veiled === 'clearing' || veiled === 'lifting';

/** Whether a walk is loading under it, which the page says in words. */
export const isLoading = (
  veiled: Veiling['veiled'],
): veiled is 'loading' | 'rising' =>
  veiled === 'loading' || veiled === 'rising';

/** What the page is under as it opens; a script's page under nothing, its frames being all it is for. */
function atFirst(): Veiling['veiled'] {
  if (isScripted()) return null;
  return world.death() === null ? 'loading' : 'dark';
}

/**
 * What the page is under, and what puts it there and lifts it. `isVeiledRef`
 * is for every frame to read; `onTaken` hears of a death's beginning, to put
 * away what stands in front of it.
 */
export function useVeil(onTaken: RefObject<() => void>) {
  const [veiled, setVeiled] = useState(atFirst);
  const isVeiledRef = useRef(veiled !== null);

  const setDying = useCallback(
    (next: Dying) => {
      if (!isVeiledRef.current) onTaken.current();
      isVeiledRef.current = true;
      setVeiled(next);
    },
    [onTaken],
  );

  /** Covers the page till the next walk is there, the dark of a death staying on as `rising`. */
  const cover = useCallback(() => {
    if (isScripted()) return;
    isVeiledRef.current = true;
    setVeiled((was) => {
      if (was === 'dark') return 'rising';
      return isOff(was) ? 'loading' : was;
    });
  }, []);

  /** Uncovers the page, once `scene` has drawn a whole frame of a player who lives. */
  const lift = useCallback(async ({ ready }: Readying) => {
    await ready();
    if (world.death() !== null) return;
    isVeiledRef.current = false;
    setVeiled((was) => (isOff(was) ? was : COMING_OFF[was]));
  }, []);

  return {
    veiled,
    isVeiled: !isOff(veiled),
    setDying,
    cover,
    lift,
    isVeiledRef,
  };
}
