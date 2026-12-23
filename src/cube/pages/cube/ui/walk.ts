import { pick } from '@/kernel/shared/lib/collections';

import { clockAt } from '@/cube/shared/lib/clock';
import {
  type Facing,
  farSideOf,
  type Pose,
  type Quad,
  type Room,
  type Sign,
} from '@/cube/entities/world';
import {
  type Abroad,
  abroad,
  type Aim,
  aimFor,
  type Around,
  asleepOn,
  awakeOn,
  bindInput,
  canClimb,
  findsLadderGone,
  glowOf,
  handsAbroad,
  handsOf,
  type Holed,
  type Input,
  INTRO_STAGE,
  isCarried,
  isPastSill,
  isStanding,
  onSill,
  outsideOf,
  plantedHoled,
  plantedWalls,
  play as playFrame,
  type Player,
  poseWithin,
  refusedAt,
  shotWithin,
  standingAt,
  steppingOut,
  STILL,
  swingingOf,
  takenOf,
  whereOf,
} from '@/cube/features/player';

import { adapted, lensAdapted } from '../lib/adaptation';
import type { Follow } from '../lib/fragment';
import { lensOf } from '../lib/lit-stage';
import { NOBODY_SIGNED_IN, NOBODYS_LOTS } from '../lib/nobody';
import {
  followPlanted,
  pushCheat,
  type Start,
  writeAwake,
  writeCheat,
} from '../lib/start';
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
import type { World } from './world';
import { worldHand } from './world-hand';

/**
 * Draws the cube into `canvas` from `start`, walked by the keyboard and
 * pointer, or by the play hook under `?play`, which sees the world as nobody
 * has changed it; its `dispose` ends the walk.
 */
export function walk(
  canvas: HTMLCanvasElement,
  { pose: start, resumable, ashore, ...fallen }: Start,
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
    setMatch,
    openInventory,
    setFree,
    open,
    offering,
  }: Hooks,
): Walk {
  const input = play ? null : bindInput(canvas, setFailure);
  // A script's walk is looked at, not listened to.
  const hearing = input === null ? null : hear(canvas);
  const phone = hearing?.phone ?? NO_PHONE;
  const others = hearing === null ? null : visitors(world, hearing.footfall);
  const holedHere = plantedHoled(setFailure);
  const hand = worldHand(play ? NOBODY_SIGNED_IN : world, setMatches);
  /** Whether the walk's address may still be written back. */
  let earned = input !== null && resumable;
  const following = (): Follow => followPlanted(start.n, fallen, setFailure);
  // A walk that starts on the shore has no address until it climbs in.
  let follow: Follow | null = earned && ashore === null ? following() : null;
  /** The body while it is out of doors, and what its eye shows there. */
  let out: Abroad | null =
    ashore === null || input === null
      ? null
      : (ashore === 'asleep' ? asleepOn : awakeOn)(
          INTRO_STAGE,
          clockAt(Date.now()).seconds,
        );
  /**
   * Whether the ladder has gone: from the frame the body first comes in by
   * the doorway, and all along for a walk that starts inside.
   */
  let ladderGone = out === null;
  /** How used the eye is to floor 1's lamps: 0 in daylight, 1 by them. */
  let indoors = out === null ? 1 : 0;
  /** The body's hands out of doors, in the frame of floor 1's room. */
  let body: readonly Quad[] = [];
  /** Whether the player has given the sign the sleeper wakes at. */
  let woken = false;
  // The quality's key changes how the scene is drawn, and leaves it asleep.
  const wake = (event: Event): void => {
    if (event instanceof KeyboardEvent && event.code === QUALITY_KEY) return;
    woken = true;
  };
  if (out?.asleep === true) {
    globalThis.addEventListener('keydown', wake);
    canvas.addEventListener('pointerdown', wake, { once: true });
  }
  // The pose is the scene's; the rest of the player rides along with it.
  let player: Player = standingAt(start);
  /**
   * The sill's edge: `unseen` until the body first goes past it and looks
   * for the ladder, `seen` until the keys that took it there are let go,
   * `free` from then, when going past it steps off.
   */
  let sill: 'unseen' | 'seen' | 'free' = 'unseen';
  /** The player as it went to the sill, while it looks for the ladder. */
  let saved: Player | null = null;
  const tellRun = runTold();

  /**
   * Shows the hint for what the hand at `pose` answers, `aim`, of a sign —
   * its room's, `sign` — or a door; the pill's is `setPill`'s.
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
    // The offer takes the pointer, so the mouse can reach its buttons.
    if (document.pointerLockElement === canvas) document.exitPointerLock();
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
  /** What the hand of `whose` answers of `here`'s shelf, `around` and the doors: nothing while it has a phone. */
  const aimAt = (whose: Player, here: Holed | null, around: Around) =>
    phone.offHook() === null
      ? aimFor(whose, { ...around, shelf: here?.shelf ?? null, isDoor })
      : null;
  /**
   * One frame of `abroad` out of doors, `dt` seconds on: the player once a
   * scene has put the body inside the cube, null while it is still out. A
   * body back from looking for the ladder is the one that went to the sill,
   * standing where the scene leaves it; one that climbed in stands whole.
   */
  const outdoors = (
    was: Abroad,
    controls: Input,
    dt: number,
  ): Player | null => {
    const { seconds } = clockAt(now());
    const next = abroad(was, controls, dt, seconds, INTRO_STAGE, woken);
    const { cues, shot, entered, asleep } = next;
    hearing?.body(cues, outsideOf(shot), now());
    if (entered) {
      out = null;
      body = [];
      const inside = poseWithin(shot);
      if (saved !== null) {
        const { u, v, yaw, elevation } = inside;
        const back = {
          ...saved,
          pose: { ...saved.pose, u, v, yaw, elevation },
        };
        saved = null;
        return back;
      }
      ladderGone = true;
      if (earned) follow ??= following();
      return standingAt(inside);
    }
    // The waking is the one scene ending on the island with the ladder up.
    const woke = was.scene !== null && next.scene === null && !next.ladderGone;
    if (woke && earned) writeAwake();
    out = next;
    body = handsAbroad(next, INTRO_STAGE);
    unreach();
    setPill(null);
    setFree(!asleep && next.scene === null);
    setWay(
      asleep
        ? 'wake'
        : findsLadderGone(next)
          ? 'gone'
          : canClimb(next, INTRO_STAGE, seconds)
            ? 'climb'
            : null,
    );
    return null;
  };

  /** Indoors, the eye gradually adjusts to floor 1's lamps. */
  const indoorsAt = (inside: Player, dt: number) => {
    const { pose, door } = inside;
    others?.move(inside);
    indoors = adapted(indoors, pose, dt);
    const shown = {
      pose,
      ladderGone,
      taken: takenOf(inside),
      moving: handsOf(inside),
      door: swingingOf(door),
      handLight: glowOf(inside),
    };
    return pose.n === 1 ? { ...shown, lens: lensAdapted(indoors) } : shown;
  };

  const scene = mountCube(canvas, {
    others,
    start,
    copy,
    lots: play ? () => NOBODYS_LOTS : lots,
    ...pick(hand, 'altered', 'finds'),
    ...pick(phone, 'offHook'),
    onFrame:
      input === null
        ? script.onFrame
        : (pose, seconds, known) => {
            // An open offer holds the body still, its keys read and dropped.
            const read = input.read();
            const controls = offering() ? STILL : read;
            if (out !== null) {
              const inside = outdoors(out, controls, seconds);
              if (inside === null) {
                others?.ashore(onSill(pose));
                const { shot } = out;
                indoors = adapted(indoors, whereOf(shot, INTRO_STAGE), seconds);
                return {
                  pose,
                  taken: null,
                  moving: body,
                  outside: outsideOf(shot),
                  lens: lensAdapted(indoors, lensOf(shot)),
                  ladderGone,
                };
              }
              player = inside;
              return indoorsAt(player, seconds);
            }
            const here = holedHere(pose);
            const was = { ...player, pose };
            const around = aroundAt(was, known);
            const faced = aimAt(was, here, around);
            // A press answers one thing: a phone, the sign here, or what play opens.
            const use = controls.use && !phone.press(was, faced, now());
            const pressedSign =
              use && faced?.at === 'sign' ? known.signOf(pose) : null;
            // One the purse does not run to is not answered: its line says why.
            const permitted =
              !isStanding(player) || hand.permits(faced, pose.n);
            player = playFrame(
              was,
              {
                ...controls,
                use: use && permitted,
                ...hand.heard(),
              },
              seconds,
              ways,
              here,
              around,
            );
            const carried = isCarried(pose, player);
            // A walk with no address to keep gets its floor's entry.
            if (carried && follow === null) pushCheat(player.pose.n);
            // Past the sill there is only the drop to the sand.
            const leaving = isPastSill(player.pose);
            if (leaving) player = { ...player, pose: onSill(player.pose) };
            const { pose: moved, cues, match } = player;
            hearing?.body(cues, moved, now());
            const standing = isStanding(player);
            if (controls.goTo === moved.n && moved.n !== pose.n) {
              earned = false;
              follow = null;
              writeCheat(moved.n);
            }
            const aim = aimAt(player, here, aroundAt(player, known));
            reach(moved, known.signOf(moved), aim);
            hand.follow(player, aim);
            phone.follow(moved, now());
            setMatch(match?.state ?? null);
            if (pressedSign !== null && standing) offer(pose, pressedSign);
            setPill(pillPromptOf(player, aim));
            setFree(true);
            const tellsRun = tellRun(moved.n, input.shifted(), seconds);
            // The canvas lets a sign's and a pill's hints take the place first.
            setWay(phone.way(aim) ?? (tellsRun ? 'run' : null));
            // A key held through the look is not a second try.
            if (
              sill === 'seen' &&
              controls.walk === 0 &&
              controls.strafe === 0
            ) {
              sill = 'free';
            }
            if (leaving && sill !== 'seen') {
              const edge = shotWithin(moved);
              const at = clockAt(now()).seconds;
              if (sill === 'unseen') {
                saved = player;
                sill = 'seen';
                out = refusedAt(edge, moved.scale, INTRO_STAGE, at);
              } else out = steppingOut(edge, moved.scale, INTRO_STAGE, at);
            }
            follow?.(moved, standing, seconds, carried);
            return indoorsAt(player, seconds);
          },
    onHeard: (heard, at) => {
      const nowMs = now();
      // A scene's eye is inside from the frame it passes the cube's face.
      hearing?.outside(
        out === null ? at : whereOf(out.shot, INTRO_STAGE),
        nowMs,
      );
      // The rooms are out of earshot of the island.
      const near = others?.bodies() ?? [];
      if (out === null) hearing?.rooms(heard, near, player.pose, nowMs);
    },
    now,
    onError: setFailure,
    onUnsupported: () => {
      setMissing(true);
    },
  });
  if (play) script.install(scene, { setPill, setMatches, openInventory });
  return {
    ...scene,
    answer: (said) => {
      input?.say(said);
    },
    ...pick(hand, 'order'),
    dispose: () => {
      input?.dispose();
      globalThis.removeEventListener('keydown', wake);
      canvas.removeEventListener('pointerdown', wake);
      others?.dispose();
      hearing?.dispose();
      scene.dispose();
    },
  };
}
