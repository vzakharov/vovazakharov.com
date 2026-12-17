import { length, sub } from '@/island/shared/globe';
import { type Look, LOOKS, nextLook, THREE_LOOKS } from '@/island/shared/play';
import type { CoastDistance } from '@/island/entities/terrain';
import { bindTimeKeys } from '@/island/features/clock';
import {
  bindEyeControls,
  type Eye,
  eyeAt,
  headingOf,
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
import type { Dropped } from '../lib/without';
import { coastOf, groundOf, SEA_LEVEL, treeGround } from '../lib/world-ground';
import type { IslandScene, MountIslandSceneParams } from './island-scene-api';
import { bindLookKeys } from './look-key';
import { type Mounted, mountPainter, unmount } from './mounted-painter';
import type { Land } from './painter';
import { tileView } from './tile-view';
import { worldBelts } from './world-belts';

const DEGREE = Math.PI / 180;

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
    remoteControls,
    canRender,
    onRendered,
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
  let shown: Look = remoteControls ? 'real' : 'plain';
  let world = firstWorld;
  /** The canvas's width over its height. */
  let aspect = 1;

  const controls = remoteControls ?? bindEyeControls(host);
  // Under play the clock moves only by `setTime`.
  const timeKeys = play ? null : (remoteControls?.time ?? bindTimeKeys(host));
  let clock = OPENING_CLOCK;

  let eye: Eye | null = null;
  /** Where the eye opens once the field lands, when not at the world's opening. */
  let pending: Pose | undefined;
  let groundAt = SEA_LEVEL;
  /** The coast the selection refines along, once the field arrives. */
  let coast: CoastDistance | undefined;
  /** What the painter draws on the world's land, once the field arrives. */
  let land: Land = [null, null];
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
  const live = () => !disposed;
  /** Seconds the frames have stepped: the look hint's clock, and under play the sea's. */
  let stepped = 0;

  const fail = (error: Error) => {
    if (failure !== null) return;
    failure = error;
    for (const waiter of waiting.splice(0)) waiter.reject(error);
    onError(error);
  };
  const belts = worldBelts(() => {
    render();
    settle();
  }, fail);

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
        land = [treeGround(coast, seed, rivers, on), rivers];
        mounted.painter.setLand?.(...land);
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
    onRendered?.();
  }

  /** Whether all the eye selects is in hand: its tiles, and the belts a painter colours them by. */
  const whole = () =>
    eye !== null &&
    mounted.up &&
    mounted.view.complete(eye, aspect) &&
    belts.given(mounted.painter);

  /** Draws and lets every placing of the eye go whose tiles are all in hand. */
  function settle(): void {
    if (waiting.length === 0 || eye === null || !mounted.up) return;
    takeIn(Infinity);
    if (!whole()) return;
    mounted.painter.settled?.();
    render();
    for (const waiter of waiting.splice(0)) waiter.resolve();
  }

  const resize = () => {
    // A window resize or a Retina display must not resize the live encoder.
    if (remoteControls) {
      mounted.painter.resize(1280, 720, 1);
      aspect = 16 / 9;
      return;
    }
    const { clientWidth: width, clientHeight: height } = host;
    mounted.painter.resize(width, height, window.devicePixelRatio);
    aspect = width / Math.max(1, height);
  };

  /** A painter for `look` on a fresh canvas, taking tiles and drawing once it is ready. */
  const mount = (look: Look): Mounted => {
    const params = { world, play, dropped, redraw: render, onError: fail };
    const made = mountPainter(host, look, params, (held) =>
      tileView({
        held,
        ground: () => ({ coast, groundAt }),
        want: (first, rest, at) => {
          pool.want(first, rest, at);
        },
      }),
    );
    made.painter.setLand?.(...land);
    made.painter.ready.then(() => {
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
  belts.give(pool, mounted.painter);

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
    belts.give(pool, mounted.painter);
    if (focused) mounted.canvas.focus();
  };
  const lookKeys =
    play || remoteControls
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
  let backup: ReturnType<typeof setInterval> | undefined;
  let last = 0;
  let lastDisplay = 0;
  let pace: Pace | undefined;
  const advanceFrame = (now: number) => {
    // Do not fill the GPU queue with frames the stream cannot use.
    if (canRender && !canRender()) return;
    const seconds = Math.min(0.1, (now - last) / 1000);
    pace = paced(pace, { ms: now - last, metres: frame(seconds), seconds });
    last = now;
  };
  const tick = (now: number) => {
    lastDisplay = now;
    // The display timestamp can predate the most recent timer draw.
    if (!remoteControls || now > last) advanceFrame(now);
    loop = requestAnimationFrame(tick);
  };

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
      lastDisplay = last;
      loop = requestAnimationFrame(tick);
      if (remoteControls) {
        // A headless window can stop receiving display callbacks while the
        // controls and encoder are still alive. Keep exactly one draw pending.
        backup = setInterval(() => {
          const now = performance.now();
          if (live() && now - lastDisplay > 120) advanceFrame(now);
        }, 1000 / 30);
      }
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
    whole,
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
      land = [null, null];
      mounted.painter.setLand?.(...land);
      mounted.painter.setWorld?.(next);
      pool = startPool(next);
      belts.give(pool, mounted.painter);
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
      clearInterval(backup);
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
