import { useSyncExternalStore } from 'react';

import { expire, heldNow, renew, subscribe } from '@/cube/features/account';

import { type Told, toldFrom } from '../lib/told';
import { openWorld } from './world';

const NOTHING_CHANGED = new Map<never, never>();

/** The page's world, as its account is one: connected while a walk tends it. */
export const world = openWorld(
  { identity: () => heldNow().identity, renew, expire, subscribe },
  NOTHING_CHANGED,
);

const untold = toldFrom(NOTHING_CHANGED);

/** All the world has told this page, up to date. */
export const useTold = (): Told =>
  useSyncExternalStore(world.onChange, world.told, () => untold);
