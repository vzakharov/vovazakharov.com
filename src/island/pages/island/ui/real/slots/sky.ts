import type { LayerMaker } from '@/island/shared/frame';

import { linearOf } from '../../../lib/land-colour';
import { skyColour } from '../../../lib/sky-colour';
import { coverLayer } from '../cover-layer';
import { FLAT_SKY } from '../flat-sky.shader.generated';

/**
 * The sky's slot in the real look, drawn first: until a sky is written, one
 * colour by the eye's height and the daylight under it.
 */
export const skyLayer: LayerMaker = (stage) =>
  coverLayer(stage, {
    label: 'flat sky',
    shader: FLAT_SKY,
    entry: 'flatSky',
    depth: false,
    block: ({ height, day }) =>
      new Float32Array([...linearOf(skyColour(height, day)), 1]),
  });
