/** Plays rounds on a canvas, by hand or back from what is written of them, and says how they go. */
import { pick } from '@/kernel/shared/lib/collections';
import type { CanDispose } from '@/kernel/shared/typings';

import { shortTurn } from '@/cube/shared/lib/turn';

import {
  type Film,
  filmOf,
  type Going,
  IDLE,
  type Input,
  type Moment,
  type Ongoing,
  recorder,
  type Round,
  roundFrom,
  type Running,
  type Scene,
  scenesOf,
  type Start,
  type Take,
  TICK_MS,
  TREMBLES,
  wayOf,
  type WithHome,
} from '@/hide-and-seek/widgets/round';

import { controlsOf, type Held, type Striking } from './controls';
import { drawn, fitted, paintsOf, type ShowingAll, type View } from './draw';
import { stroller } from './stroll';

/** The page's switches that change nothing of the round itself. */
export type Switches = ShowingAll &
  Running & {
    /** The page walks by itself. */
    walks: boolean;
    /** The player looks where the mouse is. */
    looksAtMouse: boolean;
  };

/** How far a round played back has come, in seconds, and how much of it can be looked at yet. */
export type Playing = {
  passed: number;
  read: number;
  whole: number;
  isPaused: boolean;
  /** Whether everybody ended where they did in the round itself. */
  isTrue: boolean;
};

/** How the round goes, as said ten times a second. */
export type Told = Going &
  WithHome & {
    inSight: number;
    coming: number;
    waiting: number;
    /** Whether the avengers have come as near as they come. */
    isReady: boolean;
    /** Null while it is played by hand. */
    playing: Playing | null;
  };

type Hooks = {
  onTold: (told: Told) => void;
  /** Called when the player takes over from the page walking by itself. */
  onTakenOver: () => void;
  /** Enter pressed on the map. */
  onAgain: () => void;
};

export type Game = CanDispose &
  Striking & {
    /** Lays out a round and has its avengers come, a little at every frame. Its player moves only while it is not paused. */
    begin: (start: Start) => void;
    /** Plays a round back. */
    replay: (take: Take) => void;
    switched: (switches: Switches) => void;
    pause: (isPaused: boolean) => void;
    /** Goes to `seconds` into the round played back. */
    goTo: (seconds: number) => void;
    /** The round on the map, as far as it has come. */
    take: () => Take | null;
  };

/** How many ticks lie between two tellings. */
const TOLD_TICKS = 10;
/** The most a frame moves a round on by, in milliseconds, so that a page left alone does not catch up. */
const MOST_MS = 100;
/** Milliseconds of each frame that go into having the avengers come, or into reading on a round to be played back. */
const READS_MS = 9;
/** The same, while the player waits for the avengers to come. */
const WAITS_MS = 60;
/** The rooms across the shorter side of the map, at the least and the most. */
const ACROSS = { least: 4, first: 9, most: 24 } as const;
/** Milliseconds in which a body played back turns most of the way to where it looks. */
const TURNS_MS = 70;

const inSeconds = (ticks: number): number => (ticks * TICK_MS) / 1000;

/** A round on the map, wherever its moments come from. */
type Shown = Ongoing & {
  /** `ms` later; how many ticks it moved by. */
  pass: (ms: number, held: Held, scene: Scene) => number;
  take: () => Take;
  playing: () => Playing | null;
  isReady: () => boolean;
  scenes: (moment: Moment) => Scene;
};

export function gameOn(
  map: HTMLCanvasElement,
  first: Switches,
  { onTold, onTakenOver, onAgain }: Hooks,
): Game {
  const context = map.getContext('2d');
  if (context === null) throw new Error('No canvas to draw on');
  const view: View = {
    context,
    width: 1,
    height: 1,
    across: ACROSS.first,
    ...pick(first, 'showsAll'),
    paints: paintsOf(map),
  };
  let switches = first;
  let shown: Shown | null = null;
  let film: { of: Film; at: number } | null = null;
  let isPaused = true;
  let isStriking = false;
  let strolls = stroller();
  let yaw: number | null = null;

  const strike = (): void => {
    isStriking = true;
  };
  const controls = controlsOf(map, {
    strike,
    again: onAgain,
    zoom: (by) => {
      const { least, most } = ACROSS;
      view.across = Math.min(most, Math.max(least, view.across * by));
    },
  });

  /** What the player does now: by hand, or as the page walks for them. */
  const inputOf = (
    { go, look, isFast, isIdle }: Held,
    scene: Scene,
    did: Input,
  ): Input => {
    const { walks, isRunning } = switches;
    if (!isIdle && walks) onTakenOver();
    const stroll = isIdle && walks ? strolls(scene) : null;
    const [goes, looks] = stroll === null ? [go, look] : [stroll.go, null];
    return {
      go: wayOf(goes, did.go, TREMBLES.go),
      look: wayOf(looks, did.look, TREMBLES.look),
      isRunning: goes !== null && stroll === null && (isRunning || isFast),
      strikes:
        scene.burns === 0 &&
        scene.matchesLeft > 0 &&
        (isStriking || stroll?.strikes === true),
    };
  };

  const byHand = (round: Round, start: Start): Shown => {
    const record = recorder(start);
    let [due, did, isReady] = [0, IDLE, false];
    let last = round.moment();
    return {
      ...pick(round, 'moment'),
      pass: (ms, held, scene) => {
        if (!isReady) {
          isReady = round.settle(isPaused ? READS_MS : WAITS_MS);
          last = round.moment();
          return 1;
        }
        if (isPaused) return 0;
        due += Math.min(MOST_MS, ms);
        const ticks = Math.floor(due / TICK_MS);
        due -= ticks * TICK_MS;
        if (ticks === 0) return 0;
        did = inputOf(held, scene, did);
        let input = did;
        isStriking = false;
        for (let tick = 0; tick < ticks; tick += 1) {
          // Nothing is written of a round past its player's death.
          const isAlive = round.moment().diedAt === null;
          const moment = round.tick(isAlive ? input : IDLE);
          if (!isAlive) continue;
          record.did(input);
          last = moment;
          input = { ...input, strikes: false };
        }
        return ticks;
      },
      take: () => record.take(last),
      playing: () => null,
      isReady: () => isReady,
      scenes: scenesOf(start),
    };
  };

  const playedBack = (take: Take): Shown => {
    const playing = { of: filmOf(take), at: 0 };
    isPaused = false;
    film = playing;
    const { moment, moments, run, isTrue } = playing.of;
    const at = (): number =>
      Math.max(
        0,
        Math.min(moments.length - 1, Math.floor(playing.at / TICK_MS)),
      );
    return {
      moment: () => moments[at()] ?? moment(),
      pass: (ms) => {
        run(READS_MS);
        if (moments.length === 0) return 1;
        const was = at();
        if (!isPaused) {
          const most = (moments.length - 1) * TICK_MS;
          playing.at = Math.min(most, playing.at + Math.min(MOST_MS, ms));
          if (at() >= take.tickCount) isPaused = true;
        }
        return Math.abs(at() - was);
      },
      take: () => take,
      playing: () => ({
        passed: inSeconds(at()),
        isPaused,
        read: inSeconds(Math.max(0, moments.length - 1)),
        whole: inSeconds(take.tickCount),
        isTrue: isTrue(),
      }),
      isReady: () => moments.length > 0,
      scenes: scenesOf(take),
    };
  };

  /** The scene of now, the player turned as smoothly as they turn, whatever was written of it. */
  const sceneOf = (
    { moment, scenes, playing }: Shown,
    look: number | null,
    ms: number,
  ): Scene => {
    const scene = scenes(moment());
    const { player, isCaught } = scene;
    const isByHand = playing() === null;
    if (isByHand && look !== null && !isCaught) yaw = look;
    else if (isByHand || yaw === null) ({ yaw } = player);
    else yaw += shortTurn(player.yaw - yaw) * Math.min(1, ms / TURNS_MS);
    return { ...scene, player: { ...player, yaw } };
  };

  const told = (
    scene: Scene,
    inSight: number,
    { playing, isReady, take }: Shown,
  ): Told => {
    const hunting = scene.avengers.filter(({ state }) => state !== 'homing');
    const waiting = hunting.filter(({ hides }) => hides).length;
    return {
      ...pick(
        scene,
        'room',
        'burns',
        'matchesLeft',
        'lastedFor',
        'isCaught',
        'elsewhere',
      ),
      inSight,
      coming: hunting.length - waiting,
      waiting,
      ...pick(take(), 'home'),
      isReady: isReady(),
      playing: playing(),
    };
  };

  let scene: Scene | null = null;
  let since = TOLD_TICKS;
  const frame = (ms: number): void => {
    if (shown === null) return;
    const read = controls.read();
    const held = switches.looksAtMouse ? read : { ...read, look: null };
    if (scene !== null) since += shown.pass(ms, held, scene);
    const isWalked = switches.walks && held.isIdle;
    scene = sceneOf(shown, isWalked ? null : held.look, ms);
    const { length } = drawn(view, scene);
    if (since < TOLD_TICKS && shown.playing()?.isPaused !== true) return;
    since %= TOLD_TICKS;
    onTold(told(scene, length, shown));
  };

  let was = performance.now();
  let asked = requestAnimationFrame(function next(at) {
    const ms = at - was;
    was = at;
    frame(ms);
    asked = requestAnimationFrame(next);
  });
  const sizes = new ResizeObserver(() => {
    fitted(map, view);
  });
  sizes.observe(map);

  const show = (next: Shown): void => {
    shown = next;
    scene = null;
    yaw = null;
    isStriking = false;
    strolls = stroller();
    since = TOLD_TICKS;
  };

  return {
    begin: (start) => {
      film = null;
      show(byHand(roundFrom(start), start));
    },
    replay: (take) => {
      show(playedBack(take));
    },
    switched: (next) => {
      if (next.walks && !switches.walks) strolls = stroller();
      switches = next;
      view.showsAll = next.showsAll;
    },
    strike,
    pause: (next) => {
      isPaused = next;
      if (film === null) return;
      const { moments } = film.of;
      const isAtEnd = film.at >= (moments.length - 1) * TICK_MS;
      if (!next && isAtEnd) film.at = 0;
    },
    goTo: (seconds) => {
      if (film !== null) film.at = 1000 * seconds;
    },
    take: () => shown?.take() ?? null,
    dispose: () => {
      cancelAnimationFrame(asked);
      sizes.disconnect();
      controls.dispose();
    },
  };
}
