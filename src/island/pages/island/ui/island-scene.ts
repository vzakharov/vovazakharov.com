import type { WithOnError } from '@/kernel/shared/typings';

import { length, sub } from '@/island/shared/globe';
import { type Look, LOOKS, nextLook, THREE_LOOKS } from '@/island/shared/play';
import type { CoastDistance, RiverNetwork } from '@/island/entities/terrain';
import {
  bindEyeControls,
  type Eye,
  eyeAt,
  headingOf,
  type HintShowing,
  latchHint,
  lookHint,
  NO_HINT,
  openingOf,
  pointOf,
  poseOf,
  step,
  STILL,
  withHeading,
  withHeight,
  withLook,
} from '@/island/features/eye';

import {
  advance,
  dayHours,
  heavensAt,
  OPENING_CLOCK,
  solarHours,
} from '../lib/day';
import { eyeOfPose, placeOfEye } from '../lib/eye-pose';
import { type Pace, paced } from '../lib/pace';
import type { Pose } from '../lib/place-hash';
import { startTilePool, type TilePool } from '../lib/tile-pool';
import type { FilledTile } from '../lib/tile-protocol';
import type { Dropped, Without } from '../lib/without';
import { coastOf, groundOf, SEA_LEVEL, treeGround } from '../lib/world-ground';
import type { TreeGround } from '../model/tree-placing';
import type { IslandScene, LookTold } from './island-scene-api';
import { bindLookKeys } from './look-key';
import type { Painter } from './painter';
import { realPainter } from './real/real-painter';
import { type ThreePainter, threePainter } from './three-painter';
import { type TileView, tileView } from './tile-view';
import { bindTimeKeys } from './time-keys';

const DEGREE = Math.PI / 180;

type MountIslandSceneParams = WithOnError &
  LookTold & {
    /** The world number the scene opens on. */
    world: string;
    /** Where the eye opens, when not at the world's opening. */
    pose: Pose | undefined;
    play: boolean;
    /** The costs the full looks leave out from the start: `?without=`'s. */
    without: ReadonlySet<Without>;
    /** Told each time a look hint is shown or goes; never under play. */
    onLookHint: (showing: HintShowing | undefined) => void;
  };

const unmount = ({ canvas, painter, view }: Mounted) => {
  view.dispose();
  painter.dispose();
  canvas.remove();
};

/** One painter on its canvas, and the view of the tiles it holds. */
type Mounted = {
  readonly canvas: HTMLCanvasElement;
  readonly painter: Painter;
  /** The painter, when it is three.js's. */
  readonly three: ThreePainter | null;
  readonly view: TileView;
  /** Whether the painter is ready to take tiles and draw. */
  up: boolean;
};

/**
 * The island's scene in `host`: the eye, the clock, the world's tile pool and
 * the look, drawn by a painter on a canvas of its own inside `host` — three.js
 * for its looks, raw WebGPU for the real one, each mounted afresh when the
 * look crosses from one to the other. Everything is placed relative to the
 * eye each frame.
 */
export function mountIslandScene(
  host: HTMLElement,
  {
    world: firstWorld,
    pose: firstPose,
    play,
    without,
    onError,
    onLookHint,
    onLook,
  }: MountIslandSceneParams,
): IslandScene {
  /** The real look needs WebGPU itself, which three.js's do without. */
  const offered: readonly Look[] = 'gpu' in navigator ? LOOKS : THREE_LOOKS;
  let dropping = without;
  const dropped: Dropped = { has: (cost) => dropping.has(cost) };
  let shown: Look = 'plain';
  let world = firstWorld;
  /** The canvas's width over its height. */
  let aspect = 1;

  const controls = bindEyeControls(host);
  // Under play the clock moves only by `setTime`.
  const timeKeys = play ? null : bindTimeKeys(host);
  let clock = OPENING_CLOCK;

  let eye: Eye | null = null;
  /** Where the eye opens once the field lands, when not at the world's opening. */
  let pending: Pose | undefined;
  let groundAt = SEA_LEVEL;
  /** The coast the selection refines along, once the field arrives. */
  let coast: CoastDistance | undefined;
  /** What the world's cover stands on, once the field arrives. */
  let cover: TreeGround | null = null;
  let network: RiverNetwork | null = null;
  /** The current world's tile pool. */
  let pool: TilePool;
  /** Tiles arrived and not yet handed to the painter, the oldest first. */
  const intake: FilledTile[] = [];
  const waiting: Array<{ resolve: () => void; reject: (e: Error) => void }> =
    [];
  /** The painter drawing now. */
  let mounted: Mounted;
  let failure: Error | null = null;
  let disposed = false;
  /** Seconds the frames have stepped: the look hint's clock, and under play the sea's. */
  let stepped = 0;

  const fail = (error: Error) => {
    if (failure !== null) return;
    failure = error;
    for (const waiter of waiting.splice(0)) waiter.reject(error);
    onError(error);
  };

  let built: { of: number; ms: number } | null = null;
  /** Counts the pools started, so a disposed one's late reply is told apart. */
  let generation = 0;
  /** Resolves once the first world's field is in hand. */
  const landed = Promise.withResolvers<void>();

  const budget = () => mounted.painter.tilesAFrame;

  /** A pool on `on`, whose tiles and field are taken only while it is current. */
  const startPool = (on: string): TilePool => {
    generation += 1;
    const mine = generation;
    const current = () => !disposed && mine === generation;
    const started = startTilePool(
      on,
      (tile) => {
        if (!current()) return;
        intake.push(tile);
        if (play || waiting.length > 0 || !Number.isFinite(budget())) {
          takeIn(Infinity);
          settle();
        }
      },
      (error) => {
        if (current()) fail(error);
      },
    );
    started.field.then(
      ({ field, seed, rivers, buildMs }) => {
        if (!current()) return;
        built = { of: mine, ms: buildMs };
        coast = coastOf(field, seed);
        groundAt = groundOf(coast, seed, rivers);
        cover = treeGround(coast, seed, rivers, on);
        network = rivers;
        mounted.painter.setGround?.(cover);
        mounted.painter.setRivers?.(rivers);
        mounted.view.reselect();
        landed.resolve();
      },
      (error: unknown) => {
        if (!current()) return;
        fail(error instanceof Error ? error : new Error(String(error)));
      },
    );
    return started;
  };

  /** Hands the painter up to `count` of the tiles arrived, once it can take them. */
  function takeIn(count: number): void {
    if (!mounted.up) return;
    for (const tile of intake.splice(0, count)) {
      mounted.view.add(tile, eye, aspect);
    }
  }

  function render(): void {
    if (eye === null || !mounted.up) return;
    const { height } = eye;
    mounted.view.draw(eye, aspect);
    mounted.painter.paint({
      pose: poseOf(eye, aspect),
      height,
      heavens: heavensAt(openingOf(Number(world)), clock.hours),
      stepped,
    });
  }

  /** Draws and lets every placing of the eye go whose tiles are all in hand. */
  function settle(): void {
    if (waiting.length === 0 || eye === null || !mounted.up) return;
    takeIn(Infinity);
    if (!mounted.view.complete(eye, aspect)) return;
    mounted.painter.settled?.();
    render();
    for (const waiter of waiting.splice(0)) waiter.resolve();
  }

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = host;
    mounted.painter.resize(width, height, window.devicePixelRatio);
    aspect = width / Math.max(1, height);
  };

  /** A painter for `look` on a fresh canvas, taking tiles and drawing once it is ready. */
  const mount = (look: Look): Mounted => {
    const canvas = host.ownerDocument.createElement('canvas');
    // The keys are read off `host`, and reach it from whichever canvas has the focus.
    canvas.tabIndex = 0;
    host.append(canvas);
    const params = { world, play, dropped, redraw: render, onError: fail };
    const three =
      look === 'real' ? null : threePainter(canvas, { ...params, look });
    const painter: Painter = three ?? realPainter(canvas, params);
    painter.setGround?.(cover);
    painter.setRivers?.(network);
    const made: Mounted = {
      canvas,
      painter,
      three,
      up: false,
      view: tileView({
        held: painter.tiles,
        ground: () => ({ coast, groundAt }),
        want: (first, rest, at) => {
          pool.want(first, rest, at);
        },
      }),
    };
    painter.ready.then(() => {
      if (disposed || mounted !== made) return;
      made.up = true;
      resize();
      render();
      settle();
    }, fail);
    return made;
  };
  mounted = mount(shown);
  pool = startPool(world);

  const setLook = (look: Look) => {
    if (!offered.includes(look)) return;
    shown = look;
    onLook(look);
    if (look !== 'real' && mounted.three !== null) {
      mounted.three.setLook(look);
      return;
    }
    if (look === 'real' && mounted.three === null) return;
    const focused = host.contains(host.ownerDocument.activeElement);
    unmount(mounted);
    mounted = mount(look);
    if (focused) mounted.canvas.focus();
  };
  const lookKeys = play
    ? null
    : bindLookKeys(host, () => shown, setLook, offered);

  const observer = new ResizeObserver(resize);
  observer.observe(host);

  let hint = NO_HINT;
  const frame = (dt: number) => {
    if (eye === null) return 0;
    stepped += dt;
    const from = eye;
    eye = step(eye, play ? STILL : controls.read(), dt, groundAt);
    if (timeKeys !== null) {
      const keys = timeKeys.read();
      if (keys.toggled) clock = { ...clock, running: !clock.running };
      clock = advance(clock, keys, dt);
    }
    takeIn(budget());
    render();
    const earned = play ? undefined : lookHint(eye, aspect);
    const latched = latchHint(hint, earned, stepped);
    if (latched.showing !== hint.showing) onLookHint(latched.showing);
    hint = latched;
    return length(sub(pointOf(eye), pointOf(from)));
  };

  let loop = 0;
  let last = 0;
  let pace: Pace | undefined;
  const tick = (now: number) => {
    const seconds = Math.min(0.1, (now - last) / 1000);
    pace = paced(pace, { ms: now - last, metres: frame(seconds), seconds });
    last = now;
    loop = requestAnimationFrame(tick);
  };

  const live = () => !disposed;
  const ready = (async () => {
    await Promise.all([landed.promise, mounted.painter.ready]);
    if (!live()) return;
    eye =
      pending === undefined
        ? eyeAt(openingOf(Number(world)), groundAt)
        : eyeOfPose(pending, groundAt);
    resize();
    render();
    if (!play) {
      last = performance.now();
      loop = requestAnimationFrame(tick);
    }
  })();
  ready.catch(fail);

  /** Moves the eye by `move` and resolves once every tile it then selects is drawn. */
  const placed = async (move: (from: Eye) => Eye) => {
    if (failure !== null) throw failure;
    if (eye === null) throw new Error('scene not ready');
    eye = move(eye);
    const done = new Promise<void>((resolve, reject) => {
      waiting.push({ resolve, reject });
    });
    settle();
    return done;
  };

  const placeAt = (pose: Pose) => {
    clock = { ...clock, hours: pose.hours ?? OPENING_CLOCK.hours };
    if (eye === null) {
      pending = pose;
      return;
    }
    mounted.view.forgetShown();
    eye = eyeOfPose(pose, groundAt);
  };
  if (firstPose !== undefined) placeAt(firstPose);

  return {
    ready,
    frame,
    setHeight: async (m) => placed((from) => withHeight(from, m)),
    moveTo: async (lat, lon, m) => {
      mounted.view.forgetShown();
      return placed((from) =>
        eyeAt(
          {
            lat: lat * DEGREE,
            lon: lon * DEGREE,
            height: m,
            heading: headingOf(from),
          },
          groundAt,
        ),
      );
    },
    setTime: (hours) => {
      clock = { ...clock, hours: dayHours(hours) };
      render();
    },
    turnTo: async (heading) => placed((from) => withHeading(from, heading)),
    lookTo: async (look) => placed((from) => withLook(from, look)),
    setLook,
    stepLook: () => {
      setLook(nextLook(shown, offered));
    },
    offers: (look) => offered.includes(look),
    whole: () =>
      eye !== null && mounted.up && mounted.view.complete(eye, aspect),
    look: () => shown,
    without: () => dropping,
    setWithout: (costs) => {
      dropping = costs;
      // The look dressed again, and the trees laid out again, without them.
      if (shown !== 'real') mounted.three?.setLook(shown);
    },
    backend: () => mounted.painter.backend(),
    counts: () => mounted.painter.counts?.(),
    buildMs: () => {
      if (built?.of !== generation) throw new Error('field not built');
      return built.ms;
    },
    setWorld: (next) => {
      if (next === world || disposed) return;
      world = next;
      pool.dispose();
      mounted.view.clear();
      intake.length = 0;
      // The old coast would refine the selection where the new one has none.
      coast = undefined;
      cover = null;
      network = null;
      mounted.painter.setGround?.(null);
      mounted.painter.setRivers?.(null);
      mounted.painter.setWorld?.(next);
      pool = startPool(next);
    },
    placeAt,
    where: () => {
      if (eye === null) throw new Error('scene not ready');
      const { sun } = heavensAt(openingOf(Number(world)), clock.hours);
      return {
        commit: process.env.NEXT_PUBLIC_COMMIT ?? 'dev',
        page: `${location.origin}${location.pathname}`,
        ...placeOfEye(world, eye, clock.hours, groundAt),
        solarHours: solarHours(sun, eye.at),
        tiles: mounted.view.levels(eye.at),
      };
    },
    pace: () => pace,
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(loop);
      observer.disconnect();
      controls.dispose();
      timeKeys?.dispose();
      lookKeys?.dispose();
      pool.dispose();
      unmount(mounted);
    },
  };
}
