import {
  type Cell,
  isViewers,
  roomAt,
  type WithLots,
} from '@/cube/entities/world';

import { byFloor } from './by-floor';

export type Whose = {
  /** Whether the viewer is who bought it. */
  isOwn: boolean;
};

/** A room of one floor somebody bought, and the public ID it went to. */
export type Bought = Cell & Whose & { owner: string };

/** A floor's rooms bought, as `lots` has them at each call. */
export const boughtFrom = (
  lots: WithLots['lots'],
): ((n: number) => readonly Bought[]) =>
  byFloor(lots, (now) =>
    [...now.sold].map(([key, { owner }]) => {
      const { n, ...room } = roomAt(key);
      return [n, { ...room, owner, isOwn: isViewers(now, key) }] as const;
    }),
  );
