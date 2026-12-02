import type { LayerMaker } from '@/island/shared/frame';
import { R } from '@/island/shared/globe';

import { SEA_IRRADIANCE } from '../../../lib/lamps';
import { linearOf, SEA_COLOUR } from '../../../lib/land-colour';
import { coverLayer } from '../cover-layer';
import { FLAT_SEA } from '../flat-sea.shader.generated';

/**
 * The sea's slot in the real look, drawn before the land: until a sea is
 * written, the planet's sphere in the deep sea's colour.
 */
export const seaLayer: LayerMaker = (stage) =>
  coverLayer(stage, {
    label: 'flat sea',
    shader: FLAT_SEA,
    entry: 'flatSea',
    depth: true,
    block: ({ height }) =>
      new Float32Array([
        ...linearOf(SEA_COLOUR),
        SEA_IRRADIANCE,
        R + height,
        // In float64: the difference of the two squares is lost in a float32.
        2 * R * height + height * height,
        0,
        0,
      ]),
  });
