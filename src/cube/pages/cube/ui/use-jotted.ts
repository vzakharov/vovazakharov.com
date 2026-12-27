import { useSyncExternalStore } from 'react';

import { heldNow, subscribe } from '@/cube/features/account';

import { type Jotted, openJottings, UNDRAWN } from '../lib/jottings';

/** What this page's player has on their sheets, read once the page is in a browser. */
export const jottings = openJottings(
  () => localStorage,
  () => heldNow().identity?.id ?? null,
);

// The privacy page promises that deleting a player's data takes their unpinned drawings too.
subscribe(() => {
  const { step } = heldNow();
  if (step.at === 'erased' && step.player !== null)
    jottings.forget(step.player);
});

const NONE: Jotted = { drawn: new Map(), raised: null };

/** What this page's player has on their sheets, up to date. */
export const useJotted = (): Jotted =>
  useSyncExternalStore(jottings.onChange, jottings.jotted, () => NONE);

/** What is drawn on the sheet of key `sheet` now. */
export const jottedOn = (sheet: string) =>
  jottings.jotted().drawn.get(sheet) ?? UNDRAWN;
