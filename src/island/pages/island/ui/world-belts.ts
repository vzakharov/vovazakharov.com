import type { BeltTable } from '../lib/climate-belts';
import type { TilePool } from '../lib/tile-pool';
import type { Painter } from './painter';

/**
 * A world's climate belts for the painters that colour the land by them:
 * solved once a pool, on the first such painter's asking, and given to each
 * as it mounts. `onGiven` is told when belts solved later reach a painter.
 */
export function worldBelts(
  onGiven: () => void,
  onError: (error: Error) => void,
): {
  /** Gives `painter` the belts of `pool`'s world, now or once solved; none meanwhile. */
  readonly give: (pool: TilePool, painter: Painter) => void;
  /** Whether `painter` has all the belts it draws by. */
  readonly given: (painter: Painter) => boolean;
} {
  let of: TilePool | null = null;
  let solved: BeltTable | null = null;
  let last: Painter | null = null;
  return {
    give: (pool, painter) => {
      if (painter.setBelts === undefined) return;
      last = painter;
      if (pool !== of) solved = null;
      painter.setBelts(solved);
      if (pool === of) return;
      of = pool;
      pool.belts().then((belts) => {
        if (pool !== of) return;
        solved = belts;
        last?.setBelts?.(belts);
        onGiven();
      }, onError);
    },
    given: (painter) => painter.setBelts === undefined || solved !== null,
  };
}
