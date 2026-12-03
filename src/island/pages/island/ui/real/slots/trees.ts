import type { RealLayerMaker } from '../tile-tenants';
import { canopyLayerOn } from '../trees/canopy-layer';
import { treesLayerOn } from '../trees/trees-layer';

/** The trees: the slot the real look draws them in, each tree near the eye and the forest's canopy beyond. */
export const treesLayer: RealLayerMaker = (stage, tiles) => {
  const layers = [treesLayerOn(stage, tiles), canopyLayerOn(stage, tiles)];
  return {
    prepare: (view, encoder) => {
      for (const { prepare } of layers) prepare?.(view, encoder);
    },
    draw: (pass, view, into) => {
      for (const { draw } of layers) draw(pass, view, into);
    },
    dispose: () => {
      for (const { dispose } of layers) dispose();
    },
  };
};
