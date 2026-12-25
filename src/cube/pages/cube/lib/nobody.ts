import { pick } from '@/kernel/shared/lib/collections';

import type { Denial } from '@/cube/shared/backend-protocol';
import { type Lots, UNALTERED } from '@/cube/entities/world';

import type { WorldLink } from './world-link';

/** Ends the listening to a world that never changes. */
const silent = (): void => {
  // Nothing was started.
};

const SIGN_IN_FIRST: Promise<Denial> = Promise.resolve('signed-out');

/** The world as nobody signed in finds it before anyone has changed it. */
export const NOBODY_SIGNED_IN: WorldLink = {
  altered: () => UNALTERED,
  isSignedIn: () => false,
  purse: () => null,
  owed: () => null,
  death: () => null,
  ask: async () => SIGN_IN_FIRST,
  onChange: () => silent,
};

/** The rooms bought there: none. */
export const NOBODYS_LOTS: Lots = {
  ...pick(UNALTERED, 'sold'),
  viewer: null,
};
