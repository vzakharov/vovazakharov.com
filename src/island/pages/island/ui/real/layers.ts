import type { LayerMaker } from '@/island/shared/frame';

import { cloudsLayer } from './slots/clouds';
import { seaLayer } from './slots/sea';
import { skyLayer } from './slots/sky';
import { treesLayer } from './slots/trees';

/**
 * The real look's layers in the order they draw, `land` being the tiles'.
 * Each of the others is a slot: a file under `slots/` exporting its layer's
 * maker, which whoever writes that layer changes, and nothing else here.
 */
export const realLayers = (land: LayerMaker): readonly LayerMaker[] => [
  skyLayer,
  seaLayer,
  land,
  treesLayer,
  cloudsLayer,
];
