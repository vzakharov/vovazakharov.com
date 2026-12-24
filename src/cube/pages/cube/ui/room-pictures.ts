import { pick } from '@/kernel/shared/lib/collections';
import type { CanDispose } from '@/kernel/shared/typings';

import { clockAt } from '@/cube/shared/lib/clock';
import { eyeInFrame, planted } from '@/cube/entities/world';
import { POINTS_WITHIN } from '@/cube/features/happenings';

import { viewProjection } from '../lib/camera';
import { litFrom } from '../lib/firelight';
import { airAt } from '../lib/palette';
import type { Take, Taken } from '../lib/room-take';
import { shaderOf } from '../lib/shader';
import { stillAsked } from '../lib/still-asked';
import { build } from './cube-mesh';
import type { Depicting } from './cube-scene-contract';
import { FOOTAGE_DETAIL, FOOTAGE_EVERY, tear } from './footage';
import {
  floorsFor,
  type Performed,
  performedOn,
  type Played,
} from './performed';
import { openPortalsNear } from './portals-near';
import { createRenderer } from './renderer';
import type { Stage } from './stage';

/** One picture: where it is drawn, and how it is taken. */
type Picture = Taken & {
  canvas: HTMLCanvasElement;
  /** Whether it is drawn over and over, and not but once. */
  isLive: boolean;
  /** Whether it is in view on the page. */
  isInView: boolean;
  /** How far it has been drawn: `early` before the portals near it were known, on which what stands in a room turns. */
  drawn: 'not' | 'early' | 'whole';
  /** When it was drawn last. */
  shotAt: number;
};

/** A room on the GPU. */
type Staged = Played & CanDispose & { stage: Stage; perform: Performed };

export type RoomPictures = CanDispose & {
  /**
   * Draws `take` into `canvas` until the answer is called, over and over where
   * the picture `isLive`. One is, and the rest are drawn at its size.
   */
  hang: (canvas: HTMLCanvasElement, take: Take, isLive: boolean) => () => void;
};

/** The pixels of the screen `canvas` takes. */
const pixelsOf = ({ clientWidth, clientHeight }: HTMLCanvasElement) => {
  const ratio = globalThis.devicePixelRatio;
  return {
    width: Math.max(1, Math.round(clientWidth * ratio)),
    height: Math.max(1, Math.round(clientHeight * ratio)),
  };
};

/**
 * Pictures of rooms, of what goes on there by itself and nobody in it, all
 * drawn by one renderer, one of them a frame, and copied out to each one's
 * canvas; the rooms are built one at a time, the live one first. Those out of
 * view are not drawn. For a player who asks for no motion the live one is
 * drawn once too. Null in a browser with no WebGPU.
 */
export async function openRoomPictures({
  copy,
  lots,
  altered,
  onError,
}: Depicting): Promise<RoomPictures | null> {
  const drawnOn = document.createElement('canvas');
  const renderer = await createRenderer(drawnOn, shaderOf, onError);
  if (renderer === null) return null;
  const still = stillAsked();
  const pictures = new Set<Picture>();
  /** The rooms built so far, by the take each is for; null the one under way. */
  const rooms = new Map<Take, Staged | null>();
  const search = openPortalsNear(planted.seed, POINTS_WITHIN, onError);
  let isDisposed = false;
  let frame = 0;

  const seen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      for (const picture of pictures) {
        if (picture.canvas === target) picture.isInView = isIntersecting;
      }
    }
  });

  const stageFor = async (take: Take): Promise<void> => {
    const { pose } = take;
    rooms.set(take, null);
    const mesh = await build(pose, copy, lots(), null);
    const scenery = mesh.faces(null, altered().taken);
    const floors = floorsFor(mesh, scenery, pose);
    await renderer.prepare(floors);
    if (isDisposed) return;
    const stage = renderer.stage();
    stage.upload(scenery);
    rooms.set(take, {
      mesh,
      lenses: new Set(floors),
      stage,
      perform: performedOn(stage),
      ...pick(stage, 'dispose'),
    });
  };

  /** Sizes what is drawn on as the live picture, whichever is drawn: a new size is dear. */
  const fit = (picture: Picture): void => {
    const live = [...pictures].find(({ isLive }) => isLive) ?? picture;
    const { width, height } = pixelsOf(live.canvas);
    const detail = live.take.isFootage ? FOOTAGE_DETAIL : 1;
    const [across, down] = [width, height].map((side) =>
      Math.ceil(side * detail),
    );
    if (across === undefined || down === undefined) return;
    if (Math.abs(drawnOn.width - across) > 1) drawnOn.width = across;
    if (Math.abs(drawnOn.height - down) > 1) drawnOn.height = down;
  };

  const draw = (picture: Picture, staged: Staged): void => {
    const { canvas, take, isLive } = picture;
    const { pose, fov, isFootage } = take;
    const context = canvas.getContext('2d');
    if (context === null) return;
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
    fit(picture);
    const isMoving = isLive && !still.matches;
    const at = isMoving ? take.turned(epochMs / 1000) : pose;
    const { eye } = eyeInFrame(pose, at);
    const across = drawnOn.width / drawnOn.height;
    renderer.draw({
      viewProjection: viewProjection(at, eye, across, at.scale, { fov }),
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
    const { width, height } = pixelsOf(canvas);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    context.imageSmoothingQuality = 'high';
    // In the task that drew it, before the page takes the frame away.
    context.drawImage(drawnOn, 0, 0, width, height);
    if (isMoving && isFootage) tear(context, epochMs);
    canvas.dataset['drawn'] = '';
    picture.drawn = search.near(pose) === undefined ? 'early' : 'whole';
    picture.shotAt = epochMs;
  };

  const isDue = (picture: Picture): boolean => {
    const { canvas, take, isLive, isInView, drawn, shotAt } = picture;
    if (!isInView) return false;
    if (drawn === 'not') return true;
    if (isLive && !still.matches) {
      return !take.isFootage || Date.now() - shotAt >= FOOTAGE_EVERY;
    }
    // The page has been zoomed since.
    if (canvas.width !== pixelsOf(canvas).width) return true;
    return drawn === 'early' && search.near(take.pose) !== undefined;
  };

  /** Has the next room built, and draws the next picture: the live one, where no other is due. */
  const tick = (): void => {
    frame = requestAnimationFrame(tick);
    const due = [...pictures].filter((picture) => isDue(picture));
    const [live, others] = [
      due.filter(({ isLive }) => isLive),
      due.filter(({ isLive }) => !isLive),
    ];
    const unbuilt = [...live, ...others].find(({ take }) => !rooms.has(take));
    if (unbuilt !== undefined && ![...rooms.values()].includes(null)) {
      stageFor(unbuilt.take).catch(onError);
    }
    for (const picture of [...others, ...live]) {
      const staged = rooms.get(picture.take) ?? null;
      if (staged === null) continue;
      draw(picture, staged);
      return;
    }
  };

  frame = requestAnimationFrame(tick);

  return {
    hang: (canvas, take, isLive) => {
      const picture: Picture = {
        canvas,
        take,
        isLive,
        isInView: false,
        drawn: 'not',
        shotAt: 0,
      };
      // Rather nothing than the room before, while this one is built.
      if ((rooms.get(take) ?? null) === null) delete canvas.dataset['drawn'];
      pictures.add(picture);
      seen.observe(canvas);
      return () => {
        seen.unobserve(canvas);
        pictures.delete(picture);
      };
    },
    dispose: () => {
      isDisposed = true;
      cancelAnimationFrame(frame);
      seen.disconnect();
      search.dispose();
      for (const staged of rooms.values()) staged?.dispose();
      pictures.clear();
      renderer.dispose();
    },
  };
}
