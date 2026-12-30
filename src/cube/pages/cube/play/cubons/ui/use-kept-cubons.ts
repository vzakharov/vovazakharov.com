import { useSyncExternalStore } from 'react';

import { onErased, playerNow } from '@/cube/features/account';

import { NOTHING_KEPT, openKeptCubons } from '../lib/kept-cubons';

/** Which cubons this page's player was told they have, read once the page is in a browser. */
export const keptCubons = openKeptCubons(() => localStorage, playerNow);

// The privacy page promises that deleting a player's data takes this too.
onErased(keptCubons.forget);

export const useKeptCubons = () =>
  useSyncExternalStore(
    keptCubons.onChange,
    keptCubons.kept,
    () => NOTHING_KEPT,
  );
