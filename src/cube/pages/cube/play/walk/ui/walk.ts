import { pick } from '@/kernel/shared/lib/collections';

import { shownId } from '@/cube/shared/backend-protocol';
import { keeping } from '@/cube/shared/keeping';
import { type Facing, farSideOf, type Room } from '@/cube/entities/world';
import { NOBODY_SIGNED_IN, type World } from '@/cube/features/link';
import {
  bindInput,
  boxOut,
  glowOf,
  handsOf,
  isCarried,
  isStanding,
  onSill,
  plantedHoled,
  plantedSetting,
  plantedWalls,
  play as playFrame,
  type Player,
  standingAt,
  STILL,
  swingingOf,
  takenOf,
  targetOf,
  tippedBy,
} from '@/cube/features/player';
import { strolled } from '@/cube/widgets/strolls';

import { openArcade } from '../../../arcade';
import { waterIn } from '../../../cast';
import { halfAcrossOf } from '../../../lens';
import type { Selling } from '../../../room';
import { mountCube, visitors } from '../../../scene';
<<<<<<< HEAD
import { stillAsked } from '../../../screen';
=======
import { keepingUp } from '../../../seeking';
>>>>>>> origin/main
import {
  type Follow,
  followPlanted,
  outOfPlace,
  pushCheat,
  type Start,
  writeAwake,
  writeCheat,
} from '../../../start';
import { worldHand } from '../../hand';
import { hear, NO_PHONE, voicesHeard } from '../../hearing';
import {
  type Hooks,
  pillPromptOf,
  reaching,
  signedBy,
  voiceLine,
  type Walk,
  walkDeath,
} from '../../reach';
import { walkSheet } from '../../sheets/index.node-safe';
import { NOBODYS_LOTS } from '../lib/nobodys-lots';
import { atHand } from './at-hand';
import { runTold } from './run-told';
import { scripted } from './scripted';
import { sleeper } from './sleeper';
import { walkOutside } from './walk-outside';

/**
 * Draws the cube into `canvas` from `start`, walked by the keyboard and
 * pointer, or by the play hook under `?play`, which sees the world as nobody
 * has changed it; its `dispose` ends the walk.
 */
export function walk(
  canvas: HTMLCanvasElement,
  { pose: start, resumable, isArrival, seeks, ...begun }: Start,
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
    setVoice,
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
    toPin,
    spend,
    ...deathly
  }: Hooks,
): Walk {
  const { ashore, isUntold, ...fallen } = begun;
  const input = play ? null : bindInput(canvas, setFailure, offering);
  const nameOf = (): string | null => {
    const { player } = world.told();
    return player === null ? null : shownId(player);
  };
  // A script's walk is looked at, not listened to.
  const hearing = input === null ? null : hear(canvas, nameOf);
  const phone = hearing?.phone ?? NO_PHONE;
  const others = hearing === null ? null : visitors(world, hearing.footfall);
  const voices = hearing && voicesHeard(world, hearing.ears, keeping.hears);
  const line = voiceLine(keeping, setVoice);
  if (isArrival === true) others?.arrive(start);
  const trail = keepingUp(seeks, strolled);
  const holedHere = plantedHoled(setFailure);
  /** Frees the pointer, so the mouse can reach a dialog's buttons. */
  const freePointer = (): void => {
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  };
  const link = play ? NOBODY_SIGNED_IN : world;
  const sheet = walkSheet(link, { laid, setSheetHeld, drawnOn, toPin, spend });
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
  const asleep = input !== null && ashore === 'asleep' ? sleeper(canvas) : null;
  const island = outOfPlace({ ashore, isUntold }, world.told, deathly.rise);
  // The pose is the scene's; the rest of the player rides along with it.
  let player: Player = standingAt(start);
  /** Where they look from, which at a machine is before its glass. */
  let eye = start;
  const tellRun = runTold();

  const { reach, unreach, offer } = reaching(
    { setFloor, setInReach, setDoor, open },
    freePointer,
  );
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
  const deepAt = (room: Room): number =>
    waterIn(room, (asked) => plantedSetting(asked), {
      world: link.altered(),
      epochMs: now(),
      strolled,
    });
  const abroad = walkOutside(input === null ? null : ashore, {
    now,
    woken: () => asleep?.woken() ?? false,
    sounded: (cues, at) => {
      hearing?.body(cues, at, now());
    },
    awoke: () => {
      island.awoke();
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
  /** A frame of the body indoors, `dt` seconds on, all but its hands. */
  const bodyAt = (inside: Player, dt: number) => {
    const { pose, door } = inside;
    others?.move(inside);
    const lens = abroad.lensIn(pose, dt);
    const shown = {
      pose,
      ladderGone: abroad.ladderGone(),
      taken: takenOf(inside),
      door: swingingOf(door),
      handLight: glowOf(inside),
    };
    return pose.n === 1 ? { ...shown, lens } : shown;
  };
  const still = stillAsked();
  /** The same with its hands, what is in them, and how its feet have its head. */
  const indoorsAt = (inside: Player, dt: number) => {
    const across = halfAcrossOf(aspect());
    return {
      ...bodyAt(inside, dt),
      roll: still.matches ? 0 : tippedBy(inside),
      moving: handsOf(inside, across),
      sheet: sheet.inHands(inside, across),
    };
  };

  const arcade = openArcade(hearing?.ears ?? null, hearing && world);
  const { aroundAt, isFree, aimAt } = atHand({ hand, phone, arcade }, now);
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
        : (left, seconds, known) => {
            const pose = trail.from(left, now());
            const dying = death.frame(pose, seconds, known);
            if (dying !== null) {
              arcade.quit();
              sheet.rest();
              return { ...dying, taken: null };
            }
            // An open offer holds the body still, its keys read and dropped.
            const read = input.read();
            const controls = offering() ? STILL : read;
            if (abroad.isOut()) {
              const went = abroad.frame(controls, seconds);
              if (went.inside === null) {
                const ladderGone = abroad.ladderGone();
                others?.ashore(onSill(pose), island.frame(ladderGone));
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
              // Both hands are at the machine, whatever the page lays out.
              sheet.rest();
              eye = seated;
              const body = bodyAt(player, seconds);
              return { ...body, pose: seated, moving: [] };
            }
            const here = holedHere(pose);
            const was = { ...player, pose };
            const around = aroundAt(was, known);
            const faced = aimAt(was, here, around);
            // A press answers one thing: a phone, the sign here, or what play opens.
            const pressed = controls.use && !phone.press(was, faced, now());
            const pressedSign =
              pressed && faced?.at === 'sign' ? signedBy(pose, known) : null;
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
              { ...ways, ...pick(known, 'pushed'), wading: deepAt(pose) },
              here,
              around,
            );
            const carried = isCarried(pose, player);
            // A walk with no address to keep gets its floor's entry.
            if (carried && follow === null) pushCheat(player.pose.n);
            player = abroad.held(player, controls);
            const { pose: moved, cues, match, found } = player;
            eye = moved;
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
            reach(moved, signedBy(moved, known), aim);
            hand.follow(player, { aim, target: targetOf(player, next) });
            phone.follow(moved, now());
            setHandsUp(match !== null || found !== null);
            setBoxOut(boxOut(match));
            if (pressedSign !== null && standing) offer(pressedSign);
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
      const { pose: ear } = player;
      voices?.hear(near, ear);
      const bubbles = others?.bubbles() ?? [];
      line.show(bubbles, [ear, eye], nowMs / 1000, aspect());
      if (!abroad.isOut()) {
        hearing?.rooms(heard, near, link.altered(), ear, nowMs);
      }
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
    ready: async () => {
      await scene.ready();
      trail.seen();
    },
    answer: (said) => {
      input?.say(said);
    },
    press: (what) => {
      input?.press(what);
    },
    turnVoice: line.turn,
    ...pick(hand, 'order'),
    ...pick(sheet, 'pin'),
    ...pick(arcade, 'getUp', 'hold'),
    dispose: () => {
      input?.dispose();
      asleep?.dispose();
      arcade.dispose();
      others?.dispose();
      voices?.dispose();
      hearing?.dispose();
      scene.dispose();
    },
  };
}
