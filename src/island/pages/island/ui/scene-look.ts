import {
  Color,
  type PerspectiveCamera,
  type Scene,
  type WebGPURenderer,
} from 'three/webgpu';

import { HOUR_SECONDS } from '@/nature/shared/swell';

import type { Heavens } from '@/island/shared/frame';
import { unit, type Vec3 } from '@/island/shared/globe';
import { isFine, type ThreeLook } from '@/island/shared/play';
import { MAX_HEIGHT } from '@/island/features/eye';

import { skyColour } from '../lib/sky-colour';
import type { GroundLighting } from './ground-lighting';

export type ThreeLooked = {
  /**
   * Draws in `look`, plain being the default; before the renderer is up,
   * only remembers which.
   */
  readonly setLook: (look: ThreeLook) => void;
};

export type SceneLook = ThreeLooked & {
  /** The renderer is up: dresses the scene in the current look, and draws. */
  readonly start: () => void;
  /**
   * Lights the scene for `heavens` and an eye `height` metres up at
   * `position`, and readies what the look draws from, for `camera` as it is
   * about to draw: `stepped` is the frames' seconds under play, and with none
   * the wall clock drives the sea.
   */
  readonly shine: (
    heavens: Heavens,
    position: Vec3,
    height: number,
    stepped: number | undefined,
  ) => void;
};

type SceneLookParams = {
  scene: Scene;
  renderer: WebGPURenderer;
  camera: PerspectiveCamera;
  lighting: GroundLighting;
  /** Whether the renderer runs on WebGPU, which the rippled sea needs; read once started. */
  webgpu: () => boolean;
  render: () => void;
  /** The look the scene opens in. */
  look: ThreeLook;
};

/**
 * The looks three.js draws: by default the plain one — flat colours under the
 * lamps, a sky of one colour by height and daylight — which a machine short of
 * the others' frame budget still flies smoothly; the fine one — sky, clouds,
 * haze and the sea as a surface; and the swift one, the fine one drawn
 * cheaper.
 */
export function sceneLook({
  scene,
  renderer,
  camera,
  lighting,
  webgpu,
  render,
  look: first,
}: SceneLookParams): SceneLook {
  const plainSky = new Color(skyColour(MAX_HEIGHT, 1));
  scene.background = plainSky;
  let look = first;
  const fine = () => isFine(look);
  /** Whether the renderer is up, so the backend a look's sea needs is known. */
  let started = false;
  const dress = () => {
    if (!started) return;
    const background = lighting.dress(look, webgpu());
    scene.background = background === null ? plainSky : null;
    scene.backgroundNode = background;
    render();
  };
  return {
    setLook: (next) => {
      look = next;
      dress();
    },
    start: () => {
      started = true;
      dress();
    },
    shine: (heavens, position, height, stepped) => {
      const seconds = stepped ?? Date.now() / 1000;
      const day = lighting.shine(heavens, unit(position), height, seconds);
      if (look === 'swift') lighting.clouds.prepare(renderer, camera, position);
      if (fine())
        lighting.stirSea({
          ...heavens,
          eye: position,
          time: stepped ?? seconds % HOUR_SECONDS,
        });
      else plainSky.setHex(skyColour(height, day));
    },
  };
}
