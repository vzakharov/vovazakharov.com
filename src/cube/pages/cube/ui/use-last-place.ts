import { useSyncExternalStore } from 'react';

import type { LastPlace } from '@/cube/shared/backend-protocol';
import { heldNow, subscribe } from '@/cube/features/account';
import { useTold, world } from '@/cube/widgets/session';

import { openLastPlaces } from '../lib/last-place';
import { isScripted } from '../lib/start';

const playerNow = (): string | null => heldNow().identity?.id ?? null;

/** Where this browser last had its player, for want of the world's word on it. */
export const lastPlaces = openLastPlaces(() => localStorage, playerNow);

let player: string | null = null;
// The privacy page promises that signing out and deleting a player's data both take their place.
subscribe(() => {
  const now = playerNow();
  if (player !== null && now !== player) lastPlaces.forget(player);
  player = now;
});

/** Where a walk goes on from: where the world says its player left, or else this browser; null for one yet to begin. */
export const leftNow = (): LastPlace | null =>
  world.told().left ?? (isScripted() ? null : lastPlaces.last());

const isKept = (): boolean => lastPlaces.last() !== null;

/** Whether the player has a walk to go on with. */
export function useHasLeft(): boolean {
  const { left } = useTold();
  // Whoever signs in or out may have another place kept.
  return useSyncExternalStore(subscribe, isKept, () => false) || left !== null;
}
