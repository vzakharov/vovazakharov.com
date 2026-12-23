import { clockAt } from '@/cube/shared/lib/clock';
import type { Outside, Pose, Quad, Whereabouts } from '@/cube/entities/world';
import {
  type Abroad,
  abroad,
  asleepOn,
  awakeOn,
  canClimb,
  type Cue,
  findsLadderGone,
  handsAbroad,
  type Input,
  INTRO_STAGE,
  isPastSill,
  onSill,
  outsideOf,
  type Player,
  poseWithin,
  refusedAt,
  shotWithin,
  standingAt,
  steppingOut,
  whereOf,
} from '@/cube/features/player';

import { adapted, lensAdapted } from '../lib/adaptation';
import { lensOf } from '../lib/lit-stage';
import type { OutsideLens } from '../lib/outside-lens';
import type { Start } from '../lib/start';
import type { Way } from './walk-contract';

/** What the walk does about the body out of doors, as it happens there. */
type OutsideHooks = {
  /** The instant a frame is drawn at. */
  now: () => number;
  /** Whether the player has given the sign the sleeper wakes at. */
  woken: () => boolean;
  /** Hears a frame's cues, of a body whose eye is `at`. */
  sounded: (cues: readonly Cue[], at: Outside) => void;
  /** The body has woken on the island, the ladder still up. */
  awoke: () => void;
  /** The body has climbed in for the first time. */
  climbedIn: () => void;
  /** A frame ends out of doors: what a press does, and whether the body is free. */
  out: (way: Way | null, isFree: boolean) => void;
};

/** A frame out of doors, as the scene draws it. */
type OutsideFrame = {
  outside: Outside;
  moving: readonly Quad[];
  lens: OutsideLens;
};

/**
 * The half of a walk that is out of doors: the island and the scenes on it,
 * the sill it is left by, and how used the eye is to the light of either side.
 */
export type WalkOutside = {
  isOut: () => boolean;
  /** Where the eye is while the body is out; null once it is in. */
  eye: () => Whereabouts | null;
  /**
   * One frame of a body that is out, `dt` seconds on: the player once a scene
   * has put it inside the cube, else the frame. A body back from looking for
   * the ladder is the one that went to the sill, standing where the scene
   * leaves it; one that climbed in stands whole.
   */
  frame: (
    controls: Input,
    dt: number,
  ) => { inside: Player } | { inside: null; shown: OutsideFrame };
  /** Whether the ladder has gone, for good once the body has been inside. */
  ladderGone: () => boolean;
  /** The lens of an eye that has been at `pose`, indoors, `dt` seconds more. */
  lensIn: (pose: Pose, dt: number) => OutsideLens;
  /**
   * `player` as `controls` left it, kept on the sill where it went past it:
   * the first time it looks for the ladder, and from the second it steps off.
   */
  held: (player: Player, controls: Input) => Player;
};

export function walkOutside(
  ashore: Start['ashore'],
  hooks: OutsideHooks,
): WalkOutside {
  const seconds = (): number => clockAt(hooks.now()).seconds;
  let out: Abroad | null =
    ashore === null
      ? null
      : (ashore === 'asleep' ? asleepOn : awakeOn)(INTRO_STAGE, seconds());
  let ladderGone = out === null;
  /** How used the eye is to floor 1's lamps: 0 in daylight, 1 by them. */
  let indoors = out === null ? 1 : 0;
  /**
   * The sill's edge: `unseen` until the body first goes past it and looks
   * for the ladder, `seen` until the keys that took it there are let go,
   * `free` from then, when going past it steps off.
   */
  let sill: 'unseen' | 'seen' | 'free' = 'unseen';
  /** The player as it went to the sill, while it looks for the ladder. */
  let saved: Player | null = null;

  const entered = (pose: Pose): Player => {
    out = null;
    if (saved !== null) {
      const { u, v, yaw, elevation } = pose;
      const back = {
        ...saved,
        pose: { ...saved.pose, u, v, yaw, elevation },
      };
      saved = null;
      return back;
    }
    ladderGone = true;
    hooks.climbedIn();
    return standingAt(pose);
  };

  return {
    isOut: () => out !== null,
    eye: () => (out === null ? null : whereOf(out.shot, INTRO_STAGE)),
    frame: (controls, dt) => {
      if (out === null) throw new Error('The body is inside the cube');
      const was = out;
      const at = seconds();
      const next = abroad(was, controls, dt, at, INTRO_STAGE, hooks.woken());
      const { cues, shot, asleep, scene } = next;
      const outside = outsideOf(shot);
      hooks.sounded(cues, outside);
      if (next.entered) return { inside: entered(poseWithin(shot)) };
      // The waking is the one scene ending on the island with the ladder up.
      const woke = was.scene !== null && scene === null && !next.ladderGone;
      if (woke) hooks.awoke();
      out = next;
      hooks.out(
        asleep
          ? 'wake'
          : findsLadderGone(next)
            ? 'gone'
            : canClimb(next, INTRO_STAGE, at)
              ? 'climb'
              : null,
        !asleep && scene === null,
      );
      indoors = adapted(indoors, whereOf(shot, INTRO_STAGE), dt);
      return {
        inside: null,
        shown: {
          outside,
          moving: handsAbroad(next, INTRO_STAGE),
          lens: lensAdapted(indoors, lensOf(shot)),
        },
      };
    },
    ladderGone: () => ladderGone,
    lensIn: (pose, dt) => {
      indoors = adapted(indoors, pose, dt);
      return lensAdapted(indoors);
    },
    held: (player, { walk, strafe }) => {
      // A key held through the look is not a second try.
      if (sill === 'seen' && walk === 0 && strafe === 0) sill = 'free';
      // Past the sill there is only the drop to the sand.
      if (!isPastSill(player.pose)) return player;
      const stopped = { ...player, pose: onSill(player.pose) };
      if (sill === 'seen') return stopped;
      const edge = shotWithin(stopped.pose);
      const { scale } = stopped.pose;
      if (sill === 'free') {
        out = steppingOut(edge, scale, INTRO_STAGE, seconds());
      } else {
        saved = stopped;
        sill = 'seen';
        out = refusedAt(edge, scale, INTRO_STAGE, seconds());
      }
      return stopped;
    },
  };
}
