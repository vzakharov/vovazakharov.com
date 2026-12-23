import type { Death } from '@/cube/shared/backend-protocol';
import {
  type Pose,
  type Posed,
  roomAt,
  type Spotted,
} from '@/cube/entities/world';
import { someoneAt } from '@/cube/features/happenings';

import { DYING, dyingAt, dyingEye, killerOf } from '../lib/dying';
import { risenFrom } from '../lib/rising';
import type { Start } from '../lib/start';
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
  /** Takes the being that stands `at` out of the rooms, the scene drawing it. */
  taken: (at: Spotted) => void;
  /** The being has the player. */
  contact: () => void;
};

/** The half of a walk in which the body is dead. */
export type WalkDeath = {
  /** One frame of the scene, `dt` seconds on; null while the player lives. */
  frame: (eye: Pose, dt: number, known: Known) => (Posed & Moving) | null;
};

/**
 * Plays each death `world` tells of, from the first frame its room is drawn
 * in. It runs on frames, so a tab hidden under it finds it where it was left.
 */
export function walkDeath(world: World, hooks: DeathHooks): WalkDeath {
  const still = globalThis.matchMedia(STILL_ASKED);
  let playing: { death: Death; eye: Pose; t: number } | null = null;
  let stage: 'seen' | 'hit' | 'dark' | 'risen' = 'seen';

  const begun = (death: Death, eye: Pose, known: Known) => {
    const from = dyingEye(death, eye);
    hooks.taken(killerOf(death));
    // One who comes back to a death has yet to see where it is.
    return { death, eye: from, t: known.settingOf(from) ? 0 : -UNAWARES };
  };

  return {
    frame: (eye, dt, known) => {
      const death = world.death();
      if (playing === null) {
        if (death === null) return null;
        playing = begun(death, eye, known);
      } else if (known.settingOf(playing.eye) !== null) playing.t += dt;
      world.tend();
      const { t } = playing;
      const { matches } = still;
      const { pose, killer, epochMs } = dyingAt(playing.death, playing.eye, t, {
        still: matches,
      });
      if (stage === 'seen' && t >= DYING.contact) {
        stage = 'hit';
        hooks.contact();
      }
      if (stage === 'hit' && t >= DYING.dark) {
        stage = 'dark';
        world.rise();
      }
      const purse = world.purse();
      if (
        stage === 'dark' &&
        t >= DYING.over + (purse === null ? PURSE_WITHIN : 0)
      ) {
        stage = 'risen';
        hooks.rise(risenFrom(roomAt(playing.death.pose.room), purse));
      }
      const isSeen =
        (stage === 'seen' || stage === 'hit') &&
        known.settingOf(playing.eye) !== null;
      hooks.setDying(isSeen ? 'seen' : 'dark');
      return { pose, moving: isSeen ? someoneAt(killer, epochMs) : [] };
    },
  };
}
