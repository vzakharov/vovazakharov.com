'use client';

import type { WithChildren } from '@/kernel/shared/typings';

import { KeeperContext } from '@/arcade/widgets/machine';

import { useWorldTended, world } from '@/cube/widgets/session';

import { keeperBy } from '../model/keeper';

const keeper = keeperBy(world);

/** The arcade in `children`, its scores kept by the world, which the page is connected to for as long as it is seen. */
export function KeptArcade({ children }: WithChildren) {
  useWorldTended(true);
  return <KeeperContext value={keeper}>{children}</KeeperContext>;
}
