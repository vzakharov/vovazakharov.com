import type { LayerMaker } from '@/island/shared/frame';

import { cloudsLayer } from './slots/clouds';
import { riversLayer } from './slots/rivers';
import { seaLayer } from './slots/sea';
import { skyLayer } from './slots/sky';
import { treesLayer } from './slots/trees';
import type { RealLayerMaker, TileLodge } from './tile-tenants';

/**
 * The real look's layers in the order they draw, `land` being the tiles'.
 * Each of the others is a slot: a file under `slots/` exporting its layer's
 * maker, which whoever writes that layer changes, and nothing else here.
 */
export function realLayers(
  land: LayerMaker,
  tiles: TileLodge,
): readonly LayerMaker[] {
  const slot =
    (make: RealLayerMaker): LayerMaker =>
    (stage) =>
      make(stage, tiles);
  return [
    slot(skyLayer),
    land,
    // After the land, which hides most of it before it is lit.
    slot(seaLayer),
    slot(treesLayer),
    slot(riversLayer),
    slot(cloudsLayer),
  ];
}
