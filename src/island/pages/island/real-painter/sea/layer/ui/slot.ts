import type { RealLayerMaker } from '../../../tenants';
import { planetSeaLayer } from './sea-layer';

/** The sea's slot in the real look, drawn before the land. */
export const seaLayer: RealLayerMaker = planetSeaLayer;
