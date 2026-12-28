import type { LayerMaker } from '@/island/shared/frame';

import { cloudsLayer } from '../../clouds';
import { riversLayer } from '../../rivers';
import { seaLayer } from '../../sea';
import { skyLayer } from '../../sky';
import type { RealLayerMaker, TileLodge } from '../../tenants';
import { treesLayer } from '../../trees';

/**
 * The real look's layers in the order they draw, `land` being the tiles'.
 * Each of the others is a slot: the `slot.ts` of the part it is named for,
 * exporting its layer's maker, which whoever writes that layer changes, and
 * nothing else here.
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
