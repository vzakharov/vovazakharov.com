import { useSyncExternalStore } from 'react';

import { entriesSchema, overlaid } from '@/cube/shared/backend-protocol';
import {
  expire,
  heldNow,
  onErased,
  onLeaving,
  renew,
  subscribe,
} from '@/cube/features/account';
import { openWorld, type Told, toldFrom, withEcho } from '@/cube/features/link';
import { turnOff } from '@/cube/features/push';

/**
 * The ledger as the build had it, which the server's later entries go over. A
 * build given a malformed one fails here, prerendering the page.
 */
const BAKED = overlaid(
  new Map(),
  entriesSchema.parse(JSON.parse(process.env.NEXT_PUBLIC_CUBE_LEDGER ?? '[]')),
);

/** The page's world, as its account is one: connected while a walk tends it. */
export const world = withEcho(
  openWorld(
    { identity: () => heldNow().identity, renew, expire, subscribe },
    BAKED,
  ),
);

// A browser is told of its player's creatures only while they are signed in on it.
onLeaving(async () => turnOff(world.ask));
onErased(() => {
  turnOff().catch(reportError);
});

const untold = toldFrom(BAKED);

/** All the world has told this page, up to date. */
export const useTold = (): Told =>
  useSyncExternalStore(world.onChange, world.told, () => untold);
