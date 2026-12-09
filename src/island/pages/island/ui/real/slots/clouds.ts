import type { LayerMaker } from '@/island/shared/frame';

import { cloudsLayer as shellClouds } from '../clouds/clouds-layer';

/** The clouds' slot in the real look, drawn last, over all the rest. */
export const cloudsLayer: LayerMaker = shellClouds;
