import type { RealLayerMaker } from '../tile-tenants';
import { canopyLayerOn } from '../trees/canopy-layer';
import { treesLayerOn } from '../trees/trees-layer';
import { drawsFar, drawsNear, treesShown } from '../trees/trees-shown';

/**
 * The trees: the slot the real look draws them in, each tree near the eye and
 * the forest's canopy beyond, either left out where `?trees=` says.
 */
export const treesLayer: RealLayerMaker = (stage, tiles) => {
  const shown = treesShown(globalThis.location.search);
  const layers = [
    ...(drawsNear(shown) ? [treesLayerOn(stage, tiles)] : []),
    ...(drawsFar(shown) ? [canopyLayerOn(stage, tiles)] : []),
  ];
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
