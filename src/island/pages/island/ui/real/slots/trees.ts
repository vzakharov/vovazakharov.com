import type { RealLayerMaker } from '../tile-tenants';
import { treesLayerOn } from '../trees/trees-layer';

/** The trees: the slot the real look draws them in. */
export const treesLayer: RealLayerMaker = (stage, tiles) =>
  treesLayerOn(stage, tiles);
