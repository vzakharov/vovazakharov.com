import type { LayerMaker } from '@/island/shared/frame';

import { AIR_SKY } from '../air-sky.shader.generated';
import { coverLayer } from '../cover-layer';

/** The sky's slot in the real look, drawn first: the clear air and the sun. */
export const skyLayer: LayerMaker = (stage) =>
  coverLayer(stage, {
    label: 'sky',
    shader: AIR_SKY,
    entry: 'airSkyFragment',
    depth: false,
  });
