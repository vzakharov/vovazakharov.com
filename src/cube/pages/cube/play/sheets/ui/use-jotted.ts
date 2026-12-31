import { useSyncExternalStore } from 'react';

import { onErased, playerNow } from '@/cube/features/account';

import { type Jotted, openJottings, UNDRAWN } from '../lib/jottings';

/** What this page's player has on their sheets, read once the page is in a browser. */
export const jottings = openJottings(() => localStorage, playerNow);

// The privacy page promises that deleting a player's data takes their unpinned drawings too.
onErased(jottings.forget);

const NONE: Jotted = { drawn: new Map(), raised: null };

/** What this page's player has on their sheets, up to date. */
export const useJotted = (): Jotted =>
  useSyncExternalStore(jottings.onChange, jottings.jotted, () => NONE);

/** What is drawn on the sheet of key `sheet` now. */
export const jottedOn = (sheet: string) =>
  jottings.jotted().drawn.get(sheet) ?? UNDRAWN;
