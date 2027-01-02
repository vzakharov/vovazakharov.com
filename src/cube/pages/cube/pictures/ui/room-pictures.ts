import { pick } from '@/kernel/shared/lib/collections';
import type { CanDispose, WithCanvas } from '@/kernel/shared/typings';

import { fitCanvas, pixelsOf } from '@/cube/shared/fit-canvas';
import { clockAt } from '@/cube/shared/lib/clock';
import { eyeInFrame, planted } from '@/cube/entities/world';
import { POINTS_WITHIN } from '@/cube/features/happenings';
import type { World } from '@/cube/features/link';
import { worldDrawings } from '@/cube/features/paper';

<<<<<<< HEAD:src/cube/pages/cube/pictures/ui/room-pictures.ts
import { shaderOf } from '../../floor';
import { litFrom, viewProjection } from '../../lens';
import { openPortalsNear, readyAhead } from '../../maze';
import { airAt } from '../../mesh';
import { createRenderer, type Stage } from '../../painter';
import { drawingsMade } from '../../pinned';
=======
import { shaderOf } from '../../../floor';
import { floodFrom, litFrom, viewProjection } from '../../../lens';
import { openPortalsNear, readyAhead } from '../../../maze';
import { airAt } from '../../../mesh';
import { createRenderer, type Stage } from '../../../painter';
import { drawingsMade } from '../../../pinned';
>>>>>>> origin/main:src/cube/pages/cube/page/pictures/ui/room-pictures.ts
import {
  build,
  type Building,
  floorsFor,
  type Performed,
  performedOn,
  type Played,
} from '../../room';
import { stillAsked } from '../../screen';
import type { Take, Taken } from '../lib/room-take';
import { filmed } from './filmed';
import { CCTV_FOV, FOOTAGE_DETAIL, FOOTAGE_EVERY, tear } from './footage';

/** One picture: where it is drawn, and how it is taken. */
type Picture = Taken &
  WithCanvas & {
    /** Whether it is drawn over and over, and not but once. */
    isLive: boolean;
    /** Whether it is in view on the page. */
    isInView: boolean;
    /** How far it has been drawn: `early` before the portals near it were known, on which what stands in a room turns. */
    drawn: 'not' | 'early' | 'whole';
    /** When it was drawn last. */
    shotAt: number;
  };

/** The least time between two frames of the live picture for a player who asks for no motion, in ms. */
const STILL_EVERY = 1000;

/** How many rooms no picture shows any longer are kept, for one to come back to. */
const KEPT_UNSHOWN = 3;

/** What a still has of beings. */
const NO_BEINGS = { quads: [], fires: [], badges: [], ink: [] };

/** A room on the GPU. */
type Staged = Played & CanDispose & { stage: Stage; perform: Performed };

export type RoomPictures = CanDispose & {
  /**
   * Draws `take` into `canvas` until the answer is called, over and over where
   * the picture `isLive`. One is, and the rest are drawn at its size.
   */
  hang: (canvas: HTMLCanvasElement, take: Take, isLive: boolean) => () => void;
};

/**
 * Pictures of rooms and of what goes on there by itself: no player in any, and
 * beings, as `world` tells of them, in the live one alone. One renderer draws
 * them all, one a frame, and each is copied out to its canvas; the rooms are
 * built one at a time, the live one first. Those out of view are not drawn.
 * For a player who asks for no motion the live one's camera rests, and it is
 * drawn once in `STILL_EVERY`. Null in a browser with no WebGPU.
 */
export async function openRoomPictures(
  { copy, lots, onError }: Building,
  world: World,
): Promise<RoomPictures | null> {
  const drawnOn = document.createElement('canvas');
  const renderer = await createRenderer(drawnOn, shaderOf, onError);
  if (renderer === null) return null;
  const still = stillAsked();
  const pictures = new Set<Picture>();
  /** The rooms built so far, by the take each is for; null the one under way. */
  const rooms = new Map<Take, Staged | null>();
  const search = openPortalsNear(planted, POINTS_WITHIN, onError);
  const beings = filmed(world);
  const drawingOf = drawingsMade(worldDrawings({ onError }));
  let isDisposed = false;
  let frame = 0;

  const seen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      for (const picture of pictures) {
        if (picture.canvas === target) picture.isInView = isIntersecting;
      }
    }
  });

  /** Lets go of the rooms no picture shows, the latest few left. */
  const letGo = (): void => {
    const shown = new Set([...pictures].map(({ take }) => take));
    const unshown = [...rooms].filter(([take]) => !shown.has(take));
    for (const [take, staged] of unshown.slice(0, -KEPT_UNSHOWN)) {
      staged?.dispose();
      rooms.delete(take);
    }
  };

  const stageFor = async (take: Take): Promise<void> => {
    const { pose } = take;
    letGo();
    rooms.set(take, null);
    await readyAhead(pick(pose, 'n', 'x', 'y'));
    const mesh = await build(pose, copy, lots(), null);
    const scenery = mesh.faces(null, world.altered());
    const floors = floorsFor(mesh, scenery, pose);
    await renderer.prepare(floors);
    if (isDisposed) return;
    const stage = renderer.stage();
    stage.upload(scenery);
    rooms.set(take, {
      mesh,
      lenses: new Set(floors),
      stage,
      perform: performedOn(stage, drawingOf),
      ...pick(stage, 'dispose'),
    });
  };

  /** Sizes what is drawn on as the live picture, whichever is drawn: a new size is dear. */
  const fit = (picture: Picture): void => {
    const live = [...pictures].find(({ isLive }) => isLive) ?? picture;
    const { width, height } = pixelsOf(live.canvas);
    const [across, down] = [width, height].map((side) =>
      Math.ceil(side * FOOTAGE_DETAIL),
    );
    if (across === undefined || down === undefined) return;
    if (Math.abs(drawnOn.width - across) > 1) drawnOn.width = across;
    if (Math.abs(drawnOn.height - down) > 1) drawnOn.height = down;
  };

  const draw = (picture: Picture, staged: Staged): void => {
    const { canvas, take, isLive } = picture;
    const { pose } = take;
    const context = canvas.getContext('2d');
    if (context === null) return;
    const epochMs = Date.now();
    const clock = clockAt(epochMs);
    const { mesh, lenses, stage, perform } = staged;
    const known = { epochMs, portalNear: search.near };
    const {
      quads: walkers,
      fires,
      badges,
      ink,
    } = isLive ? beings.draw(mesh, lenses, known) : NO_BEINGS;
    const { lamps, flooded } = perform(staged, {
      ...known,
      clock,
      world: world.altered(),
      offHook: null,
      among: [],
      walkers,
      badges,
      ink,
    });
    fit(picture);
    const isMoving = isLive && !still.matches;
    const at = isMoving ? take.turned(epochMs / 1000) : pose;
    const { eye } = eyeInFrame(pose, at);
    const across = drawnOn.width / drawnOn.height;
    renderer.draw({
      viewProjection: viewProjection(at, eye, across, at.scale, {
        fov: CCTV_FOV,
      }),
      eye,
      stage,
      handLight: null,
      absorbed: 0,
      through: null,
      fire: litFrom(pose, fires),
      lamps,
<<<<<<< HEAD:src/cube/pages/cube/pictures/ui/room-pictures.ts
      ...pick(mesh, 'bulbs'),
=======
      flood: floodFrom(pose, flooded),
>>>>>>> origin/main:src/cube/pages/cube/page/pictures/ui/room-pictures.ts
      clear: airAt(pose.n),
      detail: 1,
      waking: false,
      lens: pose.n,
      outdoors: null,
      ...clock,
    });
    fitCanvas(canvas);
    context.imageSmoothingQuality = 'high';
    // In the task that drew it, before the page takes the frame away.
    context.drawImage(drawnOn, 0, 0, canvas.width, canvas.height);
    if (isMoving) tear(context, epochMs);
    canvas.dataset['drawn'] = '';
    picture.drawn = search.near(pose) === undefined ? 'early' : 'whole';
    picture.shotAt = epochMs;
  };

  const isDue = (picture: Picture): boolean => {
    const { canvas, take, isLive, isInView, drawn, shotAt } = picture;
    if (!isInView) return false;
    if (drawn === 'not') return true;
    // The page has been zoomed since.
    if (canvas.width !== pixelsOf(canvas).width) return true;
    if (isLive) {
      const every = still.matches ? STILL_EVERY : FOOTAGE_EVERY;
      return Date.now() - shotAt >= every;
    }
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
      beings.dispose();
      for (const staged of rooms.values()) staged?.dispose();
      pictures.clear();
      renderer.dispose();
    },
  };
}
