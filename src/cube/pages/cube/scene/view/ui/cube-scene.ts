import { pick } from '@/kernel/shared/lib/collections';
import { asError } from '@/kernel/shared/lib/error-class';

import { heldTiming, pacedLoop } from '@/gpu/shared/frame';

import { fitCanvas } from '@/cube/shared/fit-canvas';
import { clockAt } from '@/cube/shared/lib/clock';
import { type Laddered, toCube } from '@/cube/entities/island';
import type { Emptied } from '@/cube/entities/ledger';
import {
  type Ajar,
  eyeInFrame,
  farSideOf,
  type InRoomOf,
  planted,
  type Pose,
  type Quad,
  roomKey,
  type Tipped,
} from '@/cube/entities/world';
import { POINTS_WITHIN } from '@/cube/features/happenings';
import { worldDrawings } from '@/cube/features/paper';
import { strollsFound } from '@/cube/widgets/strolls';

import { shaderOf } from '../../../floor';
import {
  acrossOf,
  FAR,
  FIRST_ROOM,
  floodFrom,
  gazeInCube,
  type HandLit,
  inEyeRoom,
  litFrom,
  OUTSIDE_FAR,
  OUTSIDE_LENS,
  type OutsideLens,
  seenInWorld,
  seenOutside,
  standsIn,
  viewProjection,
} from '../../../lens';
import { openPortalsNear, readyAhead, walkAhead } from '../../../maze';
import { airAt } from '../../../mesh';
import { widerOf } from '../../../others';
import { createRenderer, type Renderer } from '../../../painter';
import {
  drawingsMade,
  drawingsWith,
  sheetsPainted,
  worldWith,
} from '../../../pinned';
import {
  build,
  floorsFor,
  NOTHING_KNOWN,
  type Performed,
  performedOn,
  type Played,
} from '../../../room';
import { isCovered } from '../../../screen';
import type { InsideSet, SheetInHands } from '../../../start';
import type { CubeOptions, CubeScene, OutsideEye } from '../../contract';
import { keyedQuality } from '../../quality';
import { createBuilds } from '../lib/builds';
import { meshKeyOf } from '../lib/mesh-key';
import { pushedAt } from '../lib/pushed-door';
import { heldOn } from './held-board';
import { createPortalView } from './portal-view';

/**
 * Draws the cube into `canvas` from `options.start`, every animation frame
 * its pace lets through, moving the eye by `options.onFrame` and rebuilding
 * the mesh whenever the eye's room changes or `refresh` says the world has.
 */
export function mountCube(
  canvas: HTMLCanvasElement,
  {
    start,
    arcade,
    others,
    copy,
    lots,
    altered,
    hung,
    onFrame,
    onHeard,
    offHook,
    now,
    onError,
    onUnsupported,
  }: CubeOptions,
): CubeScene {
  let pose = start;
  let taken: InRoomOf | null = null;
  let moving: readonly Quad[] = [];
  /** The door the body holds open, and the one the eye sees open: that, or somebody else's. */
  let ownDoor: Ajar | null = null;
  let door: Ajar | null = null;
  /** The flame and the sheet of paper in the hands. */
  let handLight: HandLit['handLight'] = null;
  let sheet: SheetInHands | null = null;
  /**
   * What the play hook's last call set beside a pose, and the outside eye it
   * holds: the frame hook's frames clear neither.
   */
  let staged: InsideSet = {};
  let stagedEye: (OutsideEye & Laddered) | null = null;
  /** The rooms the last pose it set wants nothing left lying in. */
  let stagedEmptied: Emptied | null = null;
  /** What the frame hook last gave: the outside eye, the lens for it or for one on floor 1, the ladder, and how an eye inside is tipped. */
  let hooked: OutsideEye | null = null;
  let through: OutsideLens | null = null;
  let hookedState: Laddered & Partial<Tipped> = {};
  let renderer: Renderer | null = null;
  let perform: Performed | null = null;
  let hold: ReturnType<typeof heldOn> | null = null;
  const timing = heldTiming(() => renderer);
  /** Counts the world's changes, so a mesh built before one is rebuilt. */
  let generation = 0;
  /** Whether the door open shows another floor this instant, not the room behind it. */
  const leadsAway = (): boolean =>
    door !== null && farSideOf(door, now()) !== null;
  const meshKey = (target: Pose): string =>
    meshKeyOf(target, generation, door, leadsAway());
  /** The mesh drawn, and the pose it was built for. */
  let built: (Played & { key: string; pose: Pose }) | null = null;
  /** The pill taken as the mesh last uploaded draws it. */
  let uploadedTaken = '';
  /** The rooms with nothing left lying in it. */
  let uploadedEmptied: Emptied | null = null;
  let drawn = 0;
  let last = performance.now();
  let disposed = false;
  /** The first frame with nothing yet to come into it. */
  const firstFrame = Promise.withResolvers<void>();
  const { hinted, timed, ...quality } = keyedQuality(timing.timed);
  /** Whether the next frame draws the outside: the island's, or floor 1's. */
  const outdoorsNext = (): boolean =>
    stagedEye !== null || hooked !== null || inEyeRoom(pose).n === 1;

  const emptiedNow = (): Emptied => stagedEmptied ?? altered();
  const worldNow = () => worldWith(altered(), staged.pinned);

  const portals = createPortalView({
    copy,
    lots,
    emptied: emptiedNow,
    onError,
    renderer: () => (disposed ? null : renderer),
  });

  const search = openPortalsNear(planted, POINTS_WITHIN, onError);
  const takenKey = (): string => (taken === null ? '' : roomKey(taken.room));

  const buildFor = createBuilds<Pose>(async (target, key) => {
    const [opened, elsewhere] = [door, leadsAway()];
    await readyAhead(target, opened);
    const mesh = await build(target, copy, lots(), opened, null, elsewhere);
    const off = takenKey();
    const emptied = emptiedNow();
    const scenery = mesh.faces(taken, emptied);
    const floors = floorsFor(mesh, scenery, target);
    await Promise.all([
      renderer?.prepare(floors),
      target.n === 1 ? renderer?.prepareOutside() : null,
    ]);
    return () => {
      if (disposed || renderer === null) return;
      renderer.own.upload(scenery);
      uploadedTaken = off;
      uploadedEmptied = emptied;
      built = { key, pose: target, mesh, lenses: new Set(floors) };
      walkAhead(mesh, target, now()).catch(onError);
    };
  }, onError);

  /** The mesh build for `target`'s room: the one under way, or a new one. */
  const rebuild = (target: Pose) => buildFor(target, meshKey(target));

  // Until the eye's room has its own mesh, it is drawn in a neighbouring
  // floor's: one being left by a fall shows the floor below through its hole.
  const render = (): void => {
    if (renderer === null || perform === null) return;
    const outdoor = stagedEye ?? hooked;
    const at = outdoor === null ? inEyeRoom(pose) : FIRST_ROOM;
    if (built?.key !== meshKey(at)) rebuild(at);
    if (built === null || !standsIn(built.pose, at)) return;
    // The outside is drawn in floor 1's frame alone, which prepared it.
    const first = built.pose.n === 1;
    if (outdoor !== null && !first) return;
    const emptied = emptiedNow();
    if (takenKey() !== uploadedTaken || emptied !== uploadedEmptied) {
      renderer.own.upload(built.mesh.faces(taken, emptied));
      uploadedTaken = takenKey();
      uploadedEmptied = emptied;
    }
    const { key, lenses, mesh } = built;
    const known = { epochMs: now(), portalNear: search.near };
    const clock = clockAt(known.epochMs);
    const leaf = mesh.leaf(door);
    const told = arcade.frame({
      frame: built.pose,
      seenFrom: at,
      ...pick(mesh, 'machines'),
      ...pick(renderer.own, 'glasses'),
      ...pick(known, 'epochMs'),
    });
    const walkers = others?.draw(mesh, lenses, known);
    const { heard, lamps, flooded } = perform(built, {
      ...known,
      clock,
      room: at,
      world: worldNow(),
      offHook: offHook(),
      among: [...moving, ...told, ...leaf, ...(staged.moving ?? [])],
      walkers: walkers?.quads ?? [],
      badges: walkers?.badges ?? [],
      ink: [...(walkers?.ink ?? []), ...(staged.ink ?? [])],
    });
    hold?.(built, outdoor === null ? sheet : null);
    onHeard(heard, outdoor?.outside ?? pose);
    const { width, height } = canvas;
    const { eye, side } =
      outdoor === null
        ? eyeInFrame(built.pose, at)
        : { eye: toCube(outdoor.outside.eye), side: 1 };
    const depth = at.n - Math.log2(at.scale);
    const showsOutside = first && (outdoor !== null || at.n === 1);
    const { roll } = outdoor?.outside ?? hookedState;
    const seen = {
      viewProjection: viewProjection(
        outdoor === null ? at : gazeInCube(outdoor.outside),
        eye,
        width / height,
        side * at.scale,
        { roll, far: showsOutside ? OUTSIDE_FAR : undefined },
      ),
      eye,
    };
    const glance = { ...seen, door, leaf, at, frame: built.pose, mesh };
    const portal =
      outdoor === null
        ? portals.through({ ...glance, ...known, others })
        : null;
    others?.view(mesh.rooms, portal?.rooms);
    if (isCovered()) return;
    renderer.draw({
      ...seen,
      handLight,
      absorbed: arcade.absorbed(),
      through: portal,
      fire: litFrom(built.pose, [
        ...(staged.fires ?? []),
        ...(walkers?.fires ?? []),
      ]),
      lamps,
<<<<<<< HEAD
      ...pick(mesh, 'bulbs'),
=======
      flood: floodFrom(built.pose, flooded),
>>>>>>> origin/main
      clear: airAt(depth),
      detail: quality.detail(),
      waking: outdoor !== null,
      lens:
        outdoor?.lens ??
        (showsOutside ? (staged.lens ?? through) : null) ??
        (lenses.has(at.n) ? at.n : built.pose.n),
      outdoors: showsOutside
        ? {
            ...(outdoor === null
              ? seenInWorld(seen)
              : seenOutside(outdoor.outside, width / height)),
            ...pick(stagedEye ?? hookedState, 'ladderGone'),
          }
        : null,
      ...clock,
    });
    drawn += 1;
    // Of the world as told so far, with everybody who is in it.
    if (key === meshKey(at) && (others?.met() ?? true)) firstFrame.resolve();
  };

  const resize = (): void => {
    fitCanvas(canvas, quality.ratioFor(outdoorsNext()));
  };

  const loop = pacedLoop((time) => {
    const seconds = Math.min((time - last) / 1000, 0.1);
    last = time;
    const pushed = pushedAt(pose, built?.mesh, others, {
      world: worldNow(),
      epochMs: now(),
    });
    const { outside, lens, ladderGone, ...next } = onFrame(pose, seconds, {
      ...(built?.mesh ?? NOTHING_KNOWN),
      portalNear: search.near,
      pushed,
    });
    ({ pose, taken, moving } = next);
    ownDoor = next.door ?? staged.door ?? null;
    door = widerOf(ownDoor, pushed);
    handLight = next.handLight ?? staged.handLight ?? null;
    sheet = next.sheet ?? staged.sheet ?? null;
    taken ??= staged.taken ?? null;
    hookedState = { ladderGone, ...pick(next, 'roll') };
    through = lens ?? null;
    hooked =
      outside === undefined ? null : { outside, lens: lens ?? OUTSIDE_LENS };
    resize();
    render();
  });

  const begin = async (): Promise<void> => {
    readyAhead(inEyeRoom(start)).catch(onError);
    const created = await createRenderer(canvas, shaderOf, onError);
    if (disposed) {
      created?.dispose();
      return;
    }
    if (created === null) {
      onUnsupported();
      return;
    }
    renderer = created;
    const told = drawingsMade(worldDrawings({ onError }, { hung }));
    const drawingOf = drawingsWith(told, () => staged.pinned);
    perform = performedOn(created.own, drawingOf, hung);
    hold = heldOn(created.own);
    timing.settle(renderer);
    loop.start();
  };
  begin().catch((error: unknown) => {
    onError(asError(error));
  });

  /** A frame of what the play hook just set, built for `target`, on screen. */
  const shown = async (target: Pose): Promise<void> => {
    await rebuild(target).done;
    resize();
    render();
    // Both are asked for by the frame that first shows what they are of.
    await Promise.all([portals.settled(), sheetsPainted(), strollsFound()]);
    render();
    await renderer?.drawn();
  };

  return {
    ready: async () => firstFrame.promise,
    setPose: async (next, among = {}) => {
      await firstFrame.promise;
      const { absorbed = null, emptied } = among;
      arcade.absorb(absorbed);
      pose = next;
      staged = among;
      stagedEye = null;
      stagedEmptied =
        emptied === undefined
          ? null
          : { taken: new Set(emptied), pens: new Set(emptied) };
      ({ door = null, handLight = null, sheet = null, taken = null } = among);
      ownDoor = door;
      await shown(inEyeRoom(next));
    },
    setEye: async (
      outside,
      lens = OUTSIDE_LENS,
      { moving: among = [], ...state } = {},
    ) => {
      await firstFrame.promise;
      stagedEye = { outside, lens, ...state };
      staged = { moving: among };
      await shown(FIRST_ROOM);
    },
    here: () => {
      const outdoors = stagedEye !== null || hooked !== null;
      if (outdoors || built === null) return null;
      return {
        pose,
        across: acrossOf(canvas.width / canvas.height),
        reach: FAR * pose.scale,
        opened: ownDoor,
        epochMs: now(),
        walkers: others?.positions,
      };
    },
    adapter: () => renderer?.adapter ?? 'none',
    ...timed,
    frames: () => drawn,
    hinted,
    refresh: () => {
      generation += 1;
    },
    dispose: () => {
      disposed = true;
      loop.stop();
      quality.dispose();
      search.dispose();
      renderer?.dispose();
    },
  };
}
