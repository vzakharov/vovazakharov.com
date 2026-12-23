import { UNALTERED } from '@/cube/entities/world';

import type { WorldLink } from './world-link';

/** The world as nobody signed in finds it before anyone has changed it. */
export const NOBODY: WorldLink = {
  altered: () => UNALTERED,
  purse: () => null,
  death: () => null,
  ask: async () => Promise.resolve('signed-out'),
  onChange: () => () => undefined,
};
