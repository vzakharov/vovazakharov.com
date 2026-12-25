'use client';

import type { WithChildren } from '@/kernel/shared/typings';

import { KeeperContext } from '@/arcade/widgets/machine';

import { useHeld, useWorldTended, world } from '@/cube/widgets/session';

import { keeperBy } from '../model/keeper';

const keeper = keeperBy(world);

/** The arcade in `children`, its scores kept by the world for whoever is signed in; nobody else's page opens a connection. */
export function KeptArcade({ children }: WithChildren) {
  const { identity } = useHeld();
  useWorldTended(identity !== null);
  return <KeeperContext value={keeper}>{children}</KeeperContext>;
}
