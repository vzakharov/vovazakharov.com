import { planetSeaLayer } from '../sea/sea-layer';
import type { RealLayerMaker } from '../tile-tenants';

/** The sea's slot in the real look, drawn before the land. */
export const seaLayer: RealLayerMaker = planetSeaLayer;
