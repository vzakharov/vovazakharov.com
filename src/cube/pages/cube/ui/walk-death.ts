import type { Death } from '@/cube/shared/backend-protocol';
import { RUN_SPEED } from '@/cube/shared/lib/body';
import {
  type Altered,
  type Pose,
  type Posed,
  type Room,
  roomAt,
  type Spotted,
} from '@/cube/entities/world';
import { someoneAt } from '@/cube/features/happenings';

import {
  clearedFor,
  type DeathScene,
  DYING,
  dyingAt,
  dyingEye,
  killerOf,
  stagedDeath,
} from '../lib/dying';
import { risenFrom } from '../lib/rising';
import type { Start } from '../lib/start';
import { type Caught, offTo } from '../lib/visitors';
import type { Known } from './cube-mesh';
import type { Moving } from './cube-scene-contract';
import type { World } from './world';

/** What a player asks of a page that moves by itself. */
const STILL_ASKED = '(prefers-reduced-motion: reduce)';

/** Seconds a player first shown the room is left in it before anything turns them round. */
const UNAWARES = 0.9;

/** Seconds past the scene's end that word of what the player owns is waited for. */
const PURSE_WITHIN = 4;

/** What the screen shows of a death: its scene, or the dark after it and before a room is drawn. */
export type Dying = 'seen' | 'dark';

/** What the page does about a death. */
export type Deathly = {
  setDying: (dying: Dying) => void;
  /** The player comes back, as a walk of their own from `start`. */
  rise: (start: Start) => void;
};

/** What the rest of the walk does about it. */
type DeathHooks = Deathly & {
  /** Takes the being that stands `at` out of the rooms, the scene drawing it from there; null where it was not drawn. */
  taken: (at: Spotted) => Caught | null;
  /** The being has the player. */
  contact: () => void;
};

/** The half of a walk in which the body is dead. */
export type WalkDeath = {
  /** One frame of the scene, `dt` seconds on; null while the player lives. */
  frame: (eye: Pose, dt: number, known: Known) => (Posed & Moving) | null;
  /** `world` as the scene shows it, and as it is while the player lives. */
  seen: (world: Altered) => Altered;
};

/**
 * Plays each death `world` tells of, from the first frame its room is drawn
 * in. It runs on frames, so a tab hidden under it finds it where it was left.
 */
export function walkDeath(world: World, hooks: DeathHooks): WalkDeath {
  const still = globalThis.matchMedia(STILL_ASKED);
  let playing: { scene: DeathScene; room: Room; t: number } | null = null;
  let stage: 'seen' | 'hit' | 'dark' | 'risen' = 'seen';
  /** The frame before, while the player lived: where the eye was, and the seconds it was there. */
  let last: { eye: Pose; dt: number } | null = null;

  /** The room sides a second the body is going at, having come to `eye`. */
  const paceTo = (eye: Pose): readonly [number, number] => {
    if (last === null || last.dt === 0 || last.eye.n !== eye.n) return [0, 0];
    const [du, dv] = offTo(last.eye, eye);
    const paced = Math.hypot(du, dv) / last.dt;
    // Past a run it was carried, not going.
    return paced > 1.5 * RUN_SPEED ? [0, 0] : [du / last.dt, dv / last.dt];
  };

  const begun = (death: Death, eye: Pose, known: Known) => {
    const from = dyingEye(death, eye);
    const by = hooks.taken(killerOf(death));
    // One who comes back to a death has yet to see where it is.
    const isThere = known.settingOf(from) !== null;
    const scene = stagedDeath(death, {
      pose: from,
      pace: from === eye ? paceTo(eye) : [0, 0],
      by: isThere ? by : null,
      epochMs: Date.now(),
      still: still.matches,
    });
    return { scene, room: roomAt(death.pose.room), t: isThere ? 0 : -UNAWARES };
  };

  return {
    seen: (whole) =>
      playing === null ? whole : clearedFor(whole, playing.room),
    frame: (eye, dt, known) => {
      const death = world.death();
      if (playing === null) {
        if (death === null) {
          last = { eye, dt };
          return null;
        }
        playing = begun(death, eye, known);
      } else if (known.settingOf(playing.scene.pose) !== null) playing.t += dt;
      world.tend();
      const { scene, room, t } = playing;
      const { pose, killer, epochMs } = dyingAt(scene, t);
      /** The seconds since the mouth is at the eye. */
      const had = t - scene.contact;
      if (stage === 'seen' && had >= 0) {
        stage = 'hit';
        hooks.contact();
      }
      if (stage === 'hit' && had >= DYING.dark) {
        stage = 'dark';
        world.rise();
      }
      const purse = world.purse();
      if (
        stage === 'dark' &&
        had >= DYING.over + (purse === null ? PURSE_WITHIN : 0)
      ) {
        stage = 'risen';
        hooks.rise(risenFrom(room, purse));
      }
      const isSeen =
        (stage === 'seen' || stage === 'hit') &&
        known.settingOf(scene.pose) !== null;
      hooks.setDying(isSeen ? 'seen' : 'dark');
      return { pose, moving: isSeen ? someoneAt(killer, epochMs) : [] };
    },
  };
}
