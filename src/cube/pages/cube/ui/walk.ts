import { pick } from '@/kernel/shared/lib/collections';

import { shownId } from '@/cube/shared/backend-protocol';
import {
  type Facing,
  farSideOf,
  type Pose,
  type Room,
  type Sign,
} from '@/cube/entities/world';
import { NOBODY_SIGNED_IN, type World } from '@/cube/features/link';
import {
  type Aim,
  aimFor,
  type Around,
  bindInput,
  boxOut,
  glowOf,
  handsOf,
  type Holed,
  isCarried,
  isStanding,
  onSill,
  plantedHoled,
  plantedWalls,
  play as playFrame,
  type Player,
  standingAt,
  STILL,
  swingingOf,
  takenOf,
  targetOf,
} from '@/cube/features/player';

import { halfAcrossOf } from '../lib/camera';
import type { Follow } from '../lib/fragment';
import { NOBODYS_LOTS } from '../lib/nobodys-lots';
import {
  followPlanted,
  pushCheat,
  type Start,
  writeAwake,
  writeCheat,
} from '../lib/start';
import { openArcade } from './arcade';
import type { Known, Selling } from './cube-mesh';
import { mountCube } from './cube-scene';
import { hear } from './hearing';
import { pillPromptOf } from './pill-prompt';
import { QUALITY_KEY } from './quality';
import { runTold } from './run-told';
import { scripted } from './scripted';
import { NO_PHONE } from './telephone';
import { visitors } from './visitors';
import type { Hooks, Walk } from './walk-contract';
import { walkDeath } from './walk-death';
import { walkOutside } from './walk-outside';
<<<<<<< HEAD
=======
import { walkSheet } from './walk-sheet';
import type { World } from './world';
>>>>>>> origin/main
import { worldHand } from './world-hand';

/**
 * Draws the cube into `canvas` from `start`, walked by the keyboard and
 * pointer, or by the play hook under `?play`, which sees the world as nobody
 * has changed it; its `dispose` ends the walk.
 */
export function walk(
  canvas: HTMLCanvasElement,
  { pose: start, resumable, ashore, isArrival, ...fallen }: Start,
  play: boolean,
  { copy, lots }: Selling,
  world: World,
  {
    setFloor,
    setFailure,
    setMissing,
    setInReach,
    setDoor,
    setWay,
    setPill,
    setMatches,
    setHandsUp,
    setBoxOut,
    showBoxes,
    isLowered,
    openInventory,
    carry,
    setFree,
    open,
    signIn,
    jot,
    offering,
    laid,
    setSheetHeld,
    drawnOn,
    spend,
    ...deathly
  }: Hooks,
): Walk {
  const input = play ? null : bindInput(canvas, setFailure, offering);
  const nameOf = (): string | null => {
    const { player } = world.told();
    return player === null ? null : shownId(player);
  };
  // A script's walk is looked at, not listened to.
  const hearing = input === null ? null : hear(canvas, nameOf);
  const phone = hearing?.phone ?? NO_PHONE;
  const others = hearing === null ? null : visitors(world, hearing.footfall);
  if (isArrival === true) others?.arrive(start);
  const holedHere = plantedHoled(setFailure);
  /** Frees the pointer, so the mouse can reach a dialog's buttons. */
  const freePointer = (): void => {
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  };
  const link = play ? NOBODY_SIGNED_IN : world;
  const sheet = walkSheet(link, { laid, setSheetHeld, drawnOn, spend });
  const hand = worldHand(link, {
    ...sheet.hanging,
    show: setMatches,
    signIn: () => {
      signIn();
      freePointer();
    },
    jot,
  });
  /** Whether the walk's address may still be written back. */
  let earned = input !== null && resumable;
  const following = (): Follow => followPlanted(start.n, fallen, setFailure);
  // A walk that starts on the shore has no address until it climbs in.
  let follow: Follow | null = earned && ashore === null ? following() : null;
  /** Whether the player has given the sign the sleeper wakes at. */
  let woken = false;
  // The quality's key changes how the scene is drawn, and leaves it asleep.
  const wake = (event: Event): void => {
    if (event instanceof KeyboardEvent && event.code === QUALITY_KEY) return;
    woken = true;
  };
  if (input !== null && ashore === 'asleep') {
    globalThis.addEventListener('keydown', wake);
    canvas.addEventListener('pointerdown', wake, { once: true });
  }
  // The pose is the scene's; the rest of the player rides along with it.
  let player: Player = standingAt(start);
  const tellRun = runTold();

  /**
   * Shows the hint for `aim`, what the hand at `pose` answers, where that is a
   * door or the room's `sign`; the pill's is `setPill`'s.
   */
  const reach = (pose: Pose, sign: Sign | null, aim: Aim | null): void => {
    setFloor(pose.n);
    setInReach(aim?.at === 'sign' && sign !== null ? sign.kind : null);
    setDoor(aim?.at === 'door');
  };

  /** Opens the offer of `sign`, the sign of the room at `pose`. */
  const offer = (pose: Pose, sign: Sign): void => {
    const { n, x, y } = pose;
    const room: Room = { n, x, y };
    open({ room, sign });
    freePointer();
  };
  const unreach = (): void => {
    setFloor(null);
    setInReach(null);
    setDoor(false);
  };
  const script = scripted({ reach, unreach, offer });
  /** The instant a frame is drawn at: a script's stopped clock, or the time. */
  const now = (): number => (input === null ? script.now() : Date.now());
  /**
   * The walls at the frame's instant: an open portal leads where it does, and
   * a shut one, a door all the same, into the room behind it.
   */
  const ways = {
    ...plantedWalls,
    beyond: (door: Facing) => farSideOf(door, now()),
  };
  const { isDoor } = ways;
  /** What the room of `whose` offers the hand besides its pill and doors. */
  const aroundAt = (whose: Player, known: Known): Around => ({
    sign: known.signOf(whose.pose),
    phone: phone.ringing(whose.pose, now()),
    ...hand.around(whose, known, now() / 1000),
  });
  const abroad = walkOutside(input === null ? null : ashore, {
    now,
    woken: () => woken,
    sounded: (cues, at) => {
      hearing?.body(cues, at, now());
    },
    awoke: () => {
      if (earned) writeAwake();
    },
    climbedIn: () => {
      if (earned) follow ??= following();
    },
    out: (way, isFree) => {
      unreach();
      // Nobody has anything in their hands out there, whatever they died with.
      hand.rest();
      sheet.rest();
      setHandsUp(false);
      setBoxOut(null);
      setPill(null);
      setFree(isFree);
      setWay(way);
    },
  });

  const death = walkDeath(world, {
    ...deathly,
    taken: (at) => others?.without(at) ?? null,
    contact: () => hearing?.footfall({ kind: 'kill' }),
  });

  const aspect = (): number => canvas.clientWidth / canvas.clientHeight;
  /** Whether `whose` hands could take a machine's stick: empty, and at nothing else. */
  const isFree = (whose: Player, aim: Aim | null): boolean =>
    aim === null &&
    phone.offHook() === null &&
    isStanding(whose) &&
    whose.match === null &&
    whose.found === null;

  /** A frame of the body indoors, `dt` seconds on. */
  const indoorsAt = (inside: Player, dt: number) => {
    const { pose, door } = inside;
    others?.move(inside);
    const lens = abroad.lensIn(pose, dt);
    const across = halfAcrossOf(canvas.clientWidth / canvas.clientHeight);
    const shown = {
      pose,
      ladderGone: abroad.ladderGone(),
      taken: takenOf(inside),
<<<<<<< HEAD
      moving: handsOf(inside, halfAcrossOf(aspect())),
=======
      moving: handsOf(inside, across),
      sheet: sheet.inHands(inside, across),
>>>>>>> origin/main
      door: swingingOf(door),
      pushed: others?.ajar(now()) ?? null,
      handLight: glowOf(inside),
    };
    return pose.n === 1 ? { ...shown, lens } : shown;
  };

  const arcade = openArcade(hearing?.arcade ?? null, hearing && world);
  /** What the hand of `whose` answers of `here`'s shelf, `around` and the doors: nothing while it has a phone, no sign where it would rather play. */
  const aimAt = (whose: Player, here: Holed | null, around: Around) => {
    if (phone.offHook() !== null) return null;
    const shelf = here?.shelf ?? null;
    const aim = aimFor(whose, { ...around, shelf, isDoor });
    const isPlay =
      aim?.at === 'sign' &&
      isFree(whose, null) &&
      arcade.offers(whose.pose, around.sign?.at) !== null;
    return isPlay ? null : aim;
  };
  const scene = mountCube(canvas, {
    arcade,
    others,
    start,
    copy,
    lots: play ? () => NOBODYS_LOTS : lots,
    altered: () => death.seen(hand.altered()),
    ...pick(phone, 'offHook'),
    ...pick(sheet, 'hung'),
    onFrame:
      input === null
        ? script.onFrame
        : (pose, seconds, known) => {
            const dying = death.frame(pose, seconds, known);
            if (dying !== null) {
<<<<<<< HEAD
              arcade.quit();
=======
              sheet.rest();
>>>>>>> origin/main
              return { ...dying, taken: null };
            }
            // An open offer holds the body still, its keys read and dropped.
            const read = input.read();
            const controls = offering() ? STILL : read;
            if (abroad.isOut()) {
              const went = abroad.frame(controls, seconds);
              if (went.inside === null) {
                others?.ashore(onSill(pose));
                const ladderGone = abroad.ladderGone();
                return { pose, taken: null, ladderGone, ...went.shown };
              }
              player = went.inside;
              return indoorsAt(player, seconds);
            }
            if (controls.slot !== null) {
              hand.slot(controls.slot, player.match);
              showBoxes();
            }
            const seated = arcade.eye(seconds, aspect(), offering());
            if (seated !== null) {
              setWay('leave');
              return {
                ...indoorsAt(player, seconds),
                pose: seated,
                moving: [],
              };
            }
            const here = holedHere(pose);
            const was = { ...player, pose };
            const around = aroundAt(was, known);
            const faced = aimAt(was, here, around);
            // A press answers one thing: a phone, the sign here, or what play opens.
            const pressed = controls.use && !phone.press(was, faced, now());
            const pressedSign =
              pressed && faced?.at === 'sign' ? known.signOf(pose) : null;
            if (pressed && isFree(was, faced) && arcade.take(pose)) {
              unreach();
              setFloor(pose.n);
              setFree(false);
              return indoorsAt(player, seconds);
            }
            const use =
              pressed && (!isStanding(player) || hand.press(faced, was));
            const fire =
              controls.fire &&
              (!isStanding(player) || hand.fire(targetOf(was, around), was));
            player = playFrame(
              was,
              {
                ...controls,
                use,
                fire,
                isLowered: isLowered(),
                ...hand.heard(was),
                ...sheet.heard(was, known),
              },
              seconds,
              ways,
              here,
              around,
            );
            const carried = isCarried(pose, player);
            // A walk with no address to keep gets its floor's entry.
            if (carried && follow === null) pushCheat(player.pose.n);
            player = abroad.held(player, controls);
            const { pose: moved, cues, match, found } = player;
            hearing?.body(cues, moved, now());
            const standing = isStanding(player);
            if (controls.goTo === moved.n && moved.n !== pose.n) {
              earned = false;
              follow = null;
              writeCheat(moved.n);
              others?.arrive(moved);
            }
            const next = aroundAt(player, known);
            const aim = aimAt(player, here, next);
            reach(moved, known.signOf(moved), aim);
            hand.follow(player, { aim, target: targetOf(player, next) });
            phone.follow(moved, now());
            setHandsUp(match !== null || found !== null);
            setBoxOut(boxOut(match));
            if (pressedSign !== null && standing) offer(pose, pressedSign);
            setPill(pillPromptOf(player, aim));
            setFree(true);
            const tellsRun = tellRun(moved.n, input.shifted(), seconds);
            // The canvas lets a sign's and a pill's hints take the place first.
            setWay(
              phone.way(aim) ??
                (isFree(player, aim) ? arcade.offers(moved) : null) ??
                (tellsRun ? 'run' : null),
            );
            follow?.(moved, standing, seconds, carried);
            return indoorsAt(player, seconds);
          },
    onHeard: (heard, at) => {
      const nowMs = now();
      // A scene's eye is inside from the frame it passes the cube's face.
      hearing?.outside(abroad.eye() ?? at, nowMs);
      const near = others?.bodies() ?? [];
      hearing?.gift(world.told().gift !== null);
      if (!abroad.isOut()) hearing?.rooms(heard, near, player.pose, nowMs);
    },
    now,
    onError: setFailure,
    onUnsupported: () => {
      setMissing(true);
    },
  });
  if (play) {
    script.install(scene, {
      setPill,
      setMatches,
      openInventory,
      carry: (carried) => {
        carry(carried);
        setBoxOut(carried.out);
        showBoxes();
        setFree(true);
      },
    });
  }
  return {
    ...scene,
    answer: (said) => {
      input?.say(said);
    },
    press: (what) => {
      input?.press(what);
    },
    ...pick(hand, 'order'),
<<<<<<< HEAD
    ...pick(arcade, 'getUp', 'hold'),
=======
    ...pick(sheet, 'pin'),
>>>>>>> origin/main
    dispose: () => {
      input?.dispose();
      globalThis.removeEventListener('keydown', wake);
      canvas.removeEventListener('pointerdown', wake);
      arcade.dispose();
      others?.dispose();
      hearing?.dispose();
      scene.dispose();
    },
  };
}
