import { riversLayerOn } from '../rivers/rivers-layer';
import type { RealLayerMaker } from '../tile-tenants';

/** The rivers: the slot the real look draws them in, over the land and its trees. */
export const riversLayer: RealLayerMaker = (stage, { rivers, lodge }) =>
  riversLayerOn(stage, rivers, lodge);
