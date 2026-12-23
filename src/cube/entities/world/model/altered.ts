import type { Change } from '@/cube/shared/backend-protocol';

import type { Holdings } from './sale';

/**
 * What players have changed in the world for good, each by `roomKey`. The
 * world anyone sees is a function of place, clock and this.
 */
export type Altered = {
  /** The last change in here; 0 where nothing has changed. */
  seq: number;
  /** The rooms whose matchbox somebody has taken. */
  taken: ReadonlySet<string>;
  /** The rooms somebody has bought, whoever it was. */
  sold: Holdings;
  /**
   * The rooms no mannequin comes and goes in any more: to the beat of the one
   * standing there for good, or null while it is out.
   */
  mannequins: ReadonlyMap<string, number | null>;
};

export const UNALTERED: Altered = {
  seq: 0,
  taken: new Set(),
  sold: new Map(),
  mannequins: new Map(),
};

/**
 * `world` with `changes`, in the order of their `seq`, made to it. Those it
 * has already are passed over, so a ledger and a socket may overlap; with
 * nothing new it is `world` itself.
 */
export function altered(world: Altered, changes: readonly Change[]): Altered {
  const fresh = changes.filter(({ seq }) => seq > world.seq);
  if (fresh.length === 0) return world;
  const taken = new Set(world.taken);
  const sold = new Map(world.sold);
  const mannequins = new Map(world.mannequins);
  let { seq } = world;
  for (const change of fresh) {
    seq = change.seq;
    switch (change.what) {
      case 'taken': {
        taken.add(change.room);
        break;
      }
      case 'sold': {
        sold.set(change.room, change.mount);
        break;
      }
      case 'gone': {
        mannequins.set(change.room, null);
        break;
      }
      case 'settled': {
        mannequins.set(change.room, change.beat);
        break;
      }
      default: {
        change satisfies never;
      }
    }
  }
  return { seq, taken, sold, mannequins };
}
