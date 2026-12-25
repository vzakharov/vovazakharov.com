import { useEffect, useSyncExternalStore } from 'react';

import {
  boot,
  type Held,
  heldNow,
  NOBODY,
  subscribe,
} from '@/cube/features/account';

const nobody = (): Held => NOBODY;

/**
 * The player's account on this page. The static HTML and hydration see
 * nobody; the account boots in this hook's effect.
 */
export function useHeld(): Held {
  useEffect(boot, []);
  return useSyncExternalStore(subscribe, heldNow, nobody);
}
