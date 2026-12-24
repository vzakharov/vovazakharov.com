import { pick } from '@/kernel/shared/lib/collections';
import type { CanDispose } from '@/kernel/shared/typings';

import { clockAt } from '@/cube/shared/lib/clock';
import {
  eyeInFrame,
  planted,
  type Pose,
  type Posed,
} from '@/cube/entities/world';
import { POINTS_WITHIN } from '@/cube/features/happenings';

import { viewProjection } from '../lib/camera';
import { litFrom } from '../lib/firelight';
import { airAt } from '../lib/palette';
import { shaderOf } from '../lib/shader';
import { stillAsked } from '../lib/still-asked';
import { build } from './cube-mesh';
import type { Depicting } from './cube-scene-contract';
import {
  floorsFor,
  type Performed,
  performedOn,
  type Played,
} from './performed';
import { openPortalsNear } from './portals-near';
import { createRenderer, type Renderer } from './renderer';
import type { Stage } from './stage';

/** How far to either side of its way out the eye turns, in radians: the opening stays in the picture. */
const TURNS = 0.35;
/** The seconds it takes there and back. */
const TURNS_IN = 28;

/** One picture: where it is drawn, and the eye that looks out of the room. */
type Picture = Posed & {
  canvas: HTMLCanvasElement;
  /** Whether it is in view on the page. */
  isInView: boolean;
  /** The room on the GPU, null until it is built. */
  staged: (Played & CanDispose & { stage: Stage; perform: Performed }) | null;
  isBuilding: boolean;
  /** Whether a player who asked for stillness has their picture. */
  isTaken: boolean;
};

export type RoomPictures = CanDispose & {
  /** Draws the room at `pose` into `canvas` until the answer is called. */
  hang: (canvas: HTMLCanvasElement, pose: Pose) => () => void;
};

/** `pose` as the eye that looks round has it `seconds` past the epoch. */
const lookingRound = (pose: Pose, seconds: number): Pose => ({
  ...pose,
  yaw: pose.yaw + TURNS * Math.sin((2 * Math.PI * seconds) / TURNS_IN),
});

/**
 * Live pictures of rooms, of what goes on there by itself and nobody in it,
 * all drawn by one renderer, one of them a frame in turn, and copied out to
 * each one's canvas. Those out of view are not drawn. For a player who asks for
 * no motion each is drawn once.
 */
export function openRoomPictures({
  copy,
  lots,
  altered,
  onError,
  onUnsupported,
}: Depicting): RoomPictures {
  const drawnOn = document.createElement('canvas');
  const still = stillAsked();
  const pictures = new Set<Picture>();
  const search = openPortalsNear(planted.seed, POINTS_WITHIN, onError);
  let renderer: Renderer | null = null;
  let isDisposed = false;
  let frame = 0;

  const seen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      for (const picture of pictures) {
        if (picture.canvas === target) picture.isInView = isIntersecting;
      }
    }
  });

  const stageFor = async (
    picture: Picture,
    { prepare, stage: anew }: Renderer,
  ): Promise<void> => {
    const { pose } = picture;
    const mesh = await build(pose, copy, lots(), null);
    const scenery = mesh.faces(null, altered().taken);
    const floors = floorsFor(mesh, scenery, pose);
    await prepare(floors);
    if (isDisposed || !pictures.has(picture)) return;
    const stage = anew();
    stage.upload(scenery);
    picture.staged = {
      mesh,
      lenses: new Set(floors),
      stage,
      perform: performedOn(stage),
      ...pick(stage, 'dispose'),
    };
  };

  /** Sizes what is drawn on to `canvas`: cards a pixel apart are one size, since a new one is dear. */
  const fit = ({ clientWidth, clientHeight }: HTMLCanvasElement): void => {
    const ratio = globalThis.devicePixelRatio;
    const width = Math.max(1, Math.round(clientWidth * ratio));
    const height = Math.max(1, Math.round(clientHeight * ratio));
    if (Math.abs(drawnOn.width - width) > 1) drawnOn.width = width;
    if (Math.abs(drawnOn.height - height) > 1) drawnOn.height = height;
  };

  const draw = (picture: Picture, { draw: shoot }: Renderer): void => {
    const { canvas, pose, staged } = picture;
    const context = canvas.getContext('2d');
    if (staged === null || context === null) return;
    const epochMs = Date.now();
    const clock = clockAt(epochMs);
    const { stage, perform } = staged;
    perform(staged, {
      clock,
      epochMs,
      portalNear: search.near,
      world: altered(),
      offHook: null,
      among: [],
      walkers: [],
    });
    fit(canvas);
    const { width, height } = drawnOn;
    const at = still.matches ? pose : lookingRound(pose, epochMs / 1000);
    const { eye } = eyeInFrame(pose, at);
    shoot({
      viewProjection: viewProjection(at, eye, width / height, at.scale),
      eye,
      stage,
      handLight: null,
      through: null,
      fire: litFrom(pose, []),
      clear: airAt(pose.n),
      detail: 1,
      waking: false,
      lens: pose.n,
      outdoors: null,
      ...clock,
    });
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    // In the task that drew it, before the page takes the frame away.
    context.drawImage(drawnOn, 0, 0);
    canvas.dataset['drawn'] = '';
    // What stands in a room turns on the portals near it, once they are known.
    picture.isTaken = search.near(pose) !== undefined;
  };

  /** The next picture due, the one drawn last going to the back of the queue. */
  const tick = (): void => {
    frame = requestAnimationFrame(tick);
    if (renderer === null) return;
    for (const picture of pictures) {
      const { isInView, staged, isBuilding, isTaken } = picture;
      if (!isInView) continue;
      if (staged === null) {
        if (isBuilding) continue;
        picture.isBuilding = true;
        stageFor(picture, renderer).catch(onError);
        continue;
      }
      if (still.matches && isTaken) continue;
      draw(picture, renderer);
      pictures.delete(picture);
      pictures.add(picture);
      return;
    }
  };

  createRenderer(drawnOn, shaderOf, onError)
    .then((created) => {
      if (isDisposed) {
        created?.dispose();
        return;
      }
      if (created === null) {
        onUnsupported();
        return;
      }
      renderer = created;
      frame = requestAnimationFrame(tick);
    })
    .catch(onError);

  return {
    hang: (canvas, pose) => {
      const picture: Picture = {
        canvas,
        pose,
        isInView: false,
        staged: null,
        isBuilding: false,
        isTaken: false,
      };
      pictures.add(picture);
      seen.observe(canvas);
      return () => {
        seen.unobserve(canvas);
        pictures.delete(picture);
        picture.staged?.dispose();
      };
    },
    dispose: () => {
      isDisposed = true;
      cancelAnimationFrame(frame);
      seen.disconnect();
      search.dispose();
      for (const { staged } of pictures) staged?.dispose();
      pictures.clear();
      renderer?.dispose();
    },
  };
}
