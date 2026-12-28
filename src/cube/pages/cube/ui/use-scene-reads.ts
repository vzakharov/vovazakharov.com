import { type RefObject, useState } from 'react';

import type { Timed } from '@/gpu/shared/frame';

import type { Charting } from '@/cube/features/atlas';

import type { Counted, CubeScene } from './cube-scene-contract';
import type { FrameStage } from './frame-stages';

/**
 * What the page reads of the scene in `sceneRef` every so often: the GPU's
 * times and where the eye is, null while there is no scene, and the frames
 * drawn, none then. They never change, so what reads by them does not start
 * over on a render.
 */
export function useSceneReads(sceneRef: RefObject<CubeScene | null>) {
  const [reads] = useState<Timed<FrameStage> & Counted & Charting>(() => ({
    passTimes: () => sceneRef.current?.passTimes() ?? null,
    timing: (on) => {
      sceneRef.current?.timing(on);
    },
    frames: () => sceneRef.current?.frames() ?? 0,
    here: () => sceneRef.current?.here() ?? null,
  }));
  return reads;
}
