import { Group, PerspectiveCamera, Scene, WebGPURenderer } from 'three/webgpu';

import { NEAR } from '@/island/shared/frame';
import { R } from '@/island/shared/globe';
import type { ThreeLook } from '@/island/shared/play';
import { MAX_HEIGHT } from '@/island/features/eye';

import type { PainterParams, PaintsTiles } from '../../../../painter';
import { tileStore } from '../../../../tiles';
import { rollLattice } from '../../../lattice';
import { oceanGlobe } from '../../../sea';
import { treeView } from '../../../trees';
import { groundLighting } from '../../light';
import { sceneLook, type ThreeLooked } from './scene-look';
import { tileMeshes } from './tile-meshes';

/** Past the far side of the planet from `MAX_HEIGHT`. */
const FAR = 4 * (R + MAX_HEIGHT);

/** Device pixels a CSS pixel at most: past it a frame costs more than it shows. */
const MAX_PIXEL_RATIO = 2;

/** `setLook` draws in the look, and lays the trees out for it. */
export type ThreePainter = Required<PaintsTiles> & ThreeLooked;

/**
 * The island as three.js draws it on `canvas`, opening in `look`: three's
 * WebGPU renderer, which falls back to WebGL 2 by itself, with a logarithmic
 * depth buffer, the one depth mode both backends keep from orbit to two
 * metres. The camera sits at the origin; everything else is placed relative
 * to the eye each frame.
 */
export function threePainter(
  canvas: HTMLCanvasElement,
  {
    world,
    play,
    dropped,
    redraw,
    onError,
    look,
  }: PainterParams & { look: ThreeLook },
): ThreePainter {
  const renderer = new WebGPURenderer({
    canvas,
    antialias: true,
    logarithmicDepthBuffer: true,
  });
  const webgpu = () =>
    'isWebGPUBackend' in renderer.backend &&
    renderer.backend.isWebGPUBackend === true;
  const scene = new Scene();
  const camera = new PerspectiveCamera(50, 1, NEAR, FAR);

  const lighting = groundLighting(dropped);
  const { land, sea, standIn, ocean, lights, dressObject } = lighting;
  const trees = treeView(dressObject, dropped);
  const { setGround, rollWhole } = trees;
  trees.drawAs(look);
  const looks = sceneLook({
    scene,
    renderer,
    camera,
    lighting,
    webgpu,
    render: redraw,
    look,
  });
  const globe = oceanGlobe(ocean);
  const group = new Group();
  scene.add(globe, group, trees.group, ...lights);
  rollLattice(world);

  return {
    ready: renderer.init().then(() => {
      looks.start();
    }),
    tiles: tileStore(tileMeshes(group, { land, sea, standIn })),
    tilesAFrame: Infinity,
    resize: (width, height, ratio) => {
      renderer.setPixelRatio(Math.min(ratio, MAX_PIXEL_RATIO));
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(1, height);
    },
    paint: ({ pose, height, heavens, stepped }) => {
      const [ex, ey, ez] = pose.position;
      trees.draw(pose.position, height, stepped);
      globe.position.set(-ex, -ey, -ez);
      camera.fov = (pose.fov * 180) / Math.PI;
      camera.updateProjectionMatrix();
      camera.up.set(...pose.up);
      camera.lookAt(...pose.forward);
      looks.shine(heavens, pose.position, height, play ? stepped : undefined);
      renderer.render(scene, camera);
    },
    backend: () => (webgpu() ? 'webgpu' : 'webgl2'),
    setLook: (next) => {
      trees.drawAs(next);
      looks.setLook(next);
    },
    setWorld: rollLattice,
    setLand: setGround,
    settled: rollWhole,
    dispose: () => {
      trees.dispose();
      globe.geometry.dispose();
      lighting.dispose();
      renderer.dispose().catch((error: unknown) => {
        onError(error instanceof Error ? error : new Error(String(error)));
      });
    },
  };
}
