import type { Denial } from '@/cube/shared/backend-protocol';
import { UNALTERED } from '@/cube/entities/ledger';

import type { WorldLink } from '../model/world-link';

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
