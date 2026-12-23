import { asError } from '@/kernel/shared/lib/error-class';

import { heldTiming } from '@/gpu/shared/frame';

import { clockAt } from '@/cube/shared/lib/clock';
import { type Laddered, toCube } from '@/cube/entities/island';
import {
  type Ajar,
  eyeInFrame,
  farSideOf,
  type InRoomOf,
  planted,
  type Pose,
  type Quad,
  roomKey,
} from '@/cube/entities/world';
import { type Firelight, POINTS_WITHIN } from '@/cube/features/happenings';

import {
  acrossOf,
  FAR,
  gazeInCube,
  OUTSIDE_FAR,
  seenInWorld,
  seenOutside,
  viewProjection,
} from '../lib/camera';
import { FIRST_ROOM, inEyeRoom, standsIn } from '../lib/eye-room';
import { litFrom } from '../lib/firelight';
import { floorsIn } from '../lib/mesh';
import { OUTSIDE_LENS, type OutsideLens } from '../lib/outside-lens';
import { airAt } from '../lib/palette';
import { shaderOf } from '../lib/shader';
import type { HandLit } from '../lib/uniforms';
import { build, type Finds, type Mesh, NOTHING_KNOWN } from './cube-mesh';
import type { CubeOptions, CubeScene, OutsideEye } from './cube-scene-contract';
import { goingOn } from './going-on';
import { createPortalView } from './portal-view';
import { openPortalsNear } from './portals-near';
import { keyedQuality } from './quality';
import { createRenderer, type Renderer } from './renderer';

/**
 * Draws the cube into `canvas` every animation frame from `options.start`,
 * moving the eye by `options.onFrame` and rebuilding the mesh whenever the
 * eye's room changes or `refresh` says a purchase has.
 */
export function mountCube(
  canvas: HTMLCanvasElement,
  {
    start,
    others,
    copy,
    bought,
    altered,
    finds,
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
  let door: Ajar | null = null;
  /** The door the play hook's last call holds open. */
  let stagedDoor: Ajar | null = null;
  /** What the play hook's last call put in the rooms, and set burning there. */
  let staged: readonly Quad[] = [];
  let stagedFires: readonly Firelight[] = [];
  /** The pill the play hook's last call took off its shelf. */
  let stagedTaken: InRoomOf | null = null;
  /** The flame in the hand: the play hook's last call's, and this frame's. */
  let stagedLight: HandLit['handLight'] = null;
  let handLight: HandLit['handLight'] = null;
  /** How the play hook's last call wants the finds. */
  let stagedFinds: Finds | null = null;
  /** The outside eye the frame hook gave, and the one the play hook holds. */
  let hooked: OutsideEye | null = null;
  let stagedEye: OutsideEye | null = null;
  /**
   * The lens for an eye on floor 1 as for one outside: the frame hook's, and
   * the one a staged pose carries, which the hook's frames do not clear.
   */
  let through: OutsideLens | null = null;
  let stagedThrough: OutsideLens | null = null;
  /** The ladder as the frame hook last gave it, and the play hook's. */
  let hookedState: Laddered = {};
  let stagedState: Laddered = {};
  /** Whether the renderer holds moving quads, to drop once a frame has none. */
  let movingDrawn = false;
  let renderer: Renderer | null = null;
  const timing = heldTiming(() => renderer);
  /** Counts purchases, so a mesh built before one is rebuilt. */
  let generation = 0;
  /** Whether the door open shows another floor this instant, not the room behind it. */
  const leadsAway = (): boolean =>
    door !== null && farSideOf(door, now()) !== null;
  /**
   * What a mesh is built for: the eye's room, the door open and whether it
   * leads elsewhere, as of `generation`.
   */
  const meshKey = (target: Pose): string =>
    `${roomKey(target)}#${String(generation)}#${door === null ? '' : `${roomKey(door)}${String(door.isEast)}${leadsAway() ? '>' : ''}`}`;
  /** The mesh drawn, and `lenses`, the floors whose shaders it prepared. */
  let built: {
    key: string;
    pose: Pose;
    mesh: Mesh;
    lenses: ReadonlySet<number>;
  } | null = null;
  /** The pill taken as the mesh last uploaded draws it. */
  let uploadedTaken = '';
  /** The finds in it. */
  let uploadedFinds: Finds | null = null;
  /** The plaques the renderer holds, by their key; null for a new mesh's. */
  let uploadedPlaques: string | null = null;
  let building: { key: string; done: Promise<void> } | null = null;
  let frame = 0;
  let last = performance.now();
  let disposed = false;
  const firstFrame = Promise.withResolvers<void>();
  const { hinted, ...quality } = keyedQuality();
  /** Whether the next frame draws the outside: the island's, or floor 1's. */
  const outdoorsNext = (): boolean =>
    stagedEye !== null || hooked !== null || inEyeRoom(pose).n === 1;

  const portals = createPortalView({
    copy,
    bought,
    finds,
    onError,
    renderer: () => (disposed ? null : renderer),
  });

  const portalsNear = openPortalsNear(planted.seed, POINTS_WITHIN, onError);

  const takenKey = (): string => (taken === null ? '' : roomKey(taken.room));

  const findsNow = () => stagedFinds ?? finds();

  const upload = async (
    target: Pose,
    key: string,
    opened: Ajar | null,
  ): Promise<void> => {
    const mesh = await build(target, copy, bought(), opened, null, leadsAway());
    const off = takenKey();
    const lying = findsNow();
    const scenery = mesh.faces(taken, lying);
    const floors = [
      ...floorsIn([scenery, ...mesh.boards.map((board) => board.scenery)]),
      target.n,
    ];
    await Promise.all([
      renderer?.prepare(floors),
      target.n === 1 ? renderer?.prepareOutside() : null,
    ]);
    if (disposed || renderer === null) return;
    renderer.upload(scenery);
    uploadedPlaques = null;
    uploadedTaken = off;
    uploadedFinds = lying;
    built = { key, pose: target, mesh, lenses: new Set(floors) };
  };

  /** The mesh build for `target`'s room: the one under way, or a new one. */
  const rebuild = (target: Pose): { done: Promise<void> } => {
    const key = meshKey(target);
    if (building?.key !== key) {
      const done = upload(target, key, door);
      done.catch(onError);
      building = { key, done };
    }
    return building;
  };

  // Until the eye's room has its own mesh, it is drawn in a neighbouring
  // floor's: one being left by a fall shows the floor below through its hole.
  const render = (): void => {
    if (renderer === null) return;
    const outdoor = stagedEye ?? hooked;
    const at = outdoor === null ? inEyeRoom(pose) : FIRST_ROOM;
    if (built?.key !== meshKey(at)) rebuild(at);
    if (built === null || !standsIn(built.pose, at)) return;
    // The outside is drawn in floor 1's frame alone, which prepared it.
    const first = built.pose.n === 1;
    if (outdoor !== null && !first) return;
    const lying = findsNow();
    if (takenKey() !== uploadedTaken || lying !== uploadedFinds) {
      renderer.upload(built.mesh.faces(taken, lying));
      uploadedTaken = takenKey();
      uploadedFinds = lying;
    }
    const { lenses, mesh } = built;
    const instant = now();
    const clock = clockAt(instant);
    const plaques = mesh.plaques(instant);
    if (plaques.key !== uploadedPlaques) {
      renderer.uploadBoards([...mesh.boards, ...plaques.boards]);
      uploadedPlaques = plaques.key;
    }
    const { quads, heard } = goingOn(mesh, clock, {
      portalNear: portalsNear.near,
      altered: altered(),
      offHook: offHook(),
    });
    onHeard(heard, outdoor?.outside ?? pose);
    const leaf = mesh.leaf(door);
    const walkers = others?.draw(mesh.rooms, lenses, instant);
    const inRooms = [...moving, ...leaf, ...staged, ...quads, ...plaques.cords];
    const shown = inRooms.filter(({ room }) => lenses.has(room.n));
    const active = shown.length > 0 || (walkers?.quads.length ?? 0) > 0;
    if (active || movingDrawn) {
      renderer.uploadMoving(
        mesh.stood(shown),
        mesh.stood(walkers?.quads ?? []),
      );
      movingDrawn = active;
    }
    const { width, height } = canvas;
    const { eye, side } =
      outdoor === null
        ? eyeInFrame(built.pose, at)
        : { eye: toCube(outdoor.outside.eye), side: 1 };
    const unit = side * at.scale;
    const depth = at.n - Math.log2(at.scale);
    const showsOutside = first && (outdoor !== null || at.n === 1);
    const seen = {
      viewProjection: viewProjection(
        outdoor === null ? at : gazeInCube(outdoor.outside),
        eye,
        width / height,
        unit,
        showsOutside ? { roll: outdoor?.outside.roll, far: OUTSIDE_FAR } : {},
      ),
      eye,
    };
    const glance = { ...seen, door, leaf, at, frame: built.pose, mesh };
    const portal =
      outdoor === null
        ? portals.through({
            ...glance,
            epochMs: instant,
            others,
          })
        : null;
    others?.view(mesh.rooms, portal?.rooms);
    renderer.draw({
      ...seen,
      handLight,
      through: portal,
      fire: litFrom(built.pose, [...stagedFires, ...(walkers?.fires ?? [])]),
      clear: airAt(depth),
      detail: quality.detail(),
      waking: outdoor !== null,
      lens:
        outdoor?.lens ??
        (showsOutside ? (stagedThrough ?? through) : null) ??
        (lenses.has(at.n) ? at.n : built.pose.n),
      outdoors: showsOutside
        ? {
            ...(outdoor === null
              ? seenInWorld(seen)
              : seenOutside(outdoor.outside, width / height)),
            ...(stagedEye === null ? hookedState : stagedState),
          }
        : null,
      ...clock,
    });
    firstFrame.resolve();
  };

  // Assigning a canvas's size clears it, so only a change is assigned.
  const resize = (): void => {
    const ratio = quality.ratioFor(outdoorsNext());
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
  };

  const tick = (time: number): void => {
    const seconds = Math.min((time - last) / 1000, 0.1);
    last = time;
    const { outside, lens, ladderGone, ...next } = onFrame(
      pose,
      seconds,
      built?.mesh ?? NOTHING_KNOWN,
    );
    ({ pose, taken, moving } = next);
    door = next.door ?? stagedDoor;
    handLight = next.handLight ?? stagedLight;
    taken ??= stagedTaken;
    hookedState = { ladderGone };
    through = lens ?? null;
    hooked =
      outside === undefined ? null : { outside, lens: lens ?? OUTSIDE_LENS };
    resize();
    render();
    frame = requestAnimationFrame(tick);
  };

  const begin = async (): Promise<void> => {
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
    timing.settle(renderer);
    frame = requestAnimationFrame(tick);
  };
  begin().catch((error: unknown) => {
    onError(asError(error));
  });

  /** A frame of what the play hook just set, built for `target`, on screen. */
  const shown = async (target: Pose): Promise<void> => {
    await rebuild(target).done;
    resize();
    render();
    // A portal door's far rooms are asked for by the frame that first shows it.
    await portals.settled();
    render();
    await renderer?.drawn();
  };

  return {
    ready: async () => firstFrame.promise,
    setPose: async (
      next,
      {
        moving: among = [],
        fires = [],
        lens = null,
        taken: off = null,
        finds: found = null,
        door: held = null,
        handLight: lit = null,
      } = {},
    ) => {
      await firstFrame.promise;
      pose = next;
      stagedDoor = held;
      door = held;
      stagedLight = lit;
      handLight = lit;
      staged = among;
      stagedFires = fires;
      stagedTaken = off;
      stagedFinds =
        found === null ? null : { ...found, taken: new Set(found.taken) };
      taken = off;
      stagedEye = null;
      stagedThrough = lens;
      await shown(inEyeRoom(next));
    },
    setEye: async (
      outside,
      lens = OUTSIDE_LENS,
      { moving: among = [], ...state } = {},
    ) => {
      await firstFrame.promise;
      stagedEye = { outside, lens };
      staged = among;
      stagedState = state;
      stagedThrough = null;
      await shown(FIRST_ROOM);
    },
    here: () => {
      const outdoors = stagedEye !== null || hooked !== null;
      if (outdoors || built === null) return null;
      const across = acrossOf(canvas.width / canvas.height);
      const reach = FAR * pose.scale;
      return {
        pose,
        across,
        reach,
        opened: door,
        epochMs: now(),
        walkers: others?.positions,
      };
    },
    adapter: () => renderer?.adapter ?? 'none',
    ...timing.timed,
    hinted,
    refresh: () => {
      generation += 1;
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frame);
      quality.dispose();
      portalsNear.dispose();
      renderer?.dispose();
    },
  };
}
