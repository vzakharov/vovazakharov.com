import type { RealLayerMaker } from '../../tenants';
import { riversLayerOn } from './rivers-layer';

/** The rivers: the slot the real look draws them in, over the land and its trees. */
export const riversLayer: RealLayerMaker = (stage, { rivers, lodge }) =>
  riversLayerOn(stage, rivers, lodge);
