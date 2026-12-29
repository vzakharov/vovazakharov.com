import type { Hushing } from '@/kernel/shared/typings';

import type { Rendering } from '@/sound/shared/signal';

import { type Pose, roomKey } from '@/cube/entities/world';
import { plantedWalls } from '@/cube/features/player';
import {
  type Follower,
  type Following,
  isWhole,
  LAWS,
  levelAt,
  piecework,
  placedFrom,
} from '@/cube/features/sound';
import { undecided } from '@/cube/features/voice';

import { reachOf } from '../../others';
import type { Cry } from '../lib/cry';

/** The drawings' cries, heard from where each hangs. */
type Cries = Hushing & {
  /**
   * A frame's cries, heard now or about to be, for an ear at `ear` at `now`,
   * in seconds since the epoch. One begun is followed to its end, told of
   * again or not.
   */
  hear: (cries: readonly Cry[], ear: Pose, now: number) => void;
};

/** A cry, made ahead of its time, and what it sounds from once it has begun. */
type Known = { cry: Cry; made: Rendering; from: Follower<'cry'> | null };

/** Seconds a cry cut short takes to go. */
const CUT = 0.1;

/** The hertz above which little of a cry gets out of the paper it is shut in. */
const THROUGH_PAPER = 800;

/** Has cries made at `rate` between frames, and heard through `scape`. */
export function criesHeard(scape: Following, rate: number): Cries {
  const works = piecework();
  const known = new Map<string, Known>();
  return {
    hear: (cries, ear, now) => {
      for (const cry of cries) {
        const { room, seconds, voice, sinceEpoch } = cry;
        const key = `${roomKey(room)}/cry/${String(sinceEpoch)}`;
        if (room.n !== ear.n || known.has(key)) continue;
        const made = undecided(voice, seconds, rate);
        known.set(key, { cry, made, from: null });
        works.add(made);
      }
      for (const [key, one] of known) {
        const { cry, made } = one;
        const { room, source, loudness, sinceEpoch, seconds } = cry;
        const into = now - sinceEpoch;
        if (into > seconds) {
          one.from?.letGo(CUT);
          known.delete(key);
          continue;
        }
        if (into < 0 || !isWhole(made)) continue;
        if (one.from === null) {
          one.from = scape.follow(['cry']);
          one.from?.play('cry', made, { into });
        }
        const reach = reachOf(plantedWalls, ear, { room, at: source });
        const placed = placedFrom(reach);
        one.from?.place({
          ...placed,
          dulledAt: Math.min(placed.dulledAt, THROUGH_PAPER),
          levels: { cry: loudness * levelAt(LAWS.cry, reach) },
        });
      }
    },
    stop: () => {
      works.stop();
      for (const { from } of known.values()) from?.letGo(CUT);
      known.clear();
    },
  };
}
