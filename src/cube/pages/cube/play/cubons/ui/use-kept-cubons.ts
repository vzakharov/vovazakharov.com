import { useSyncExternalStore } from 'react';

import { heldNow, playerNow, subscribe } from '@/cube/features/account';

import { NOTHING_KEPT, openKeptCubons } from '../lib/kept-cubons';

/** What this page's player was told of their cubons and which they shared here, read once the page is in a browser. */
export const keptCubons = openKeptCubons(() => localStorage, playerNow);

// The privacy page promises that deleting a player's data takes this too.
subscribe(() => {
  const { step } = heldNow();
  if (step.at === 'erased' && step.player !== null)
    keptCubons.forget(step.player);
});

export const useKeptCubons = () =>
  useSyncExternalStore(
    keptCubons.onChange,
    keptCubons.kept,
    () => NOTHING_KEPT,
  );
