import type { Hushing } from '@/kernel/shared/typings';

import type { Rendering } from '@/sound/shared/signal';

import type { InRoomOf, Pose } from '@/cube/entities/world';
import type { Lasting } from '@/cube/features/happenings';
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

import { reachOf } from '../../../others';

/** What a lasting sound carries as. */
type Carried = keyof typeof LAWS;

/** Sounds that go on for a while, each heard from where it is. */
type Lingering = Hushing & {
  /**
   * A frame's sounds, heard now or about to be, for an ear at `ear` at `now`,
   * in seconds since the epoch. One begun is followed to its end, told of again
   * or not.
   */
  hear: (
    told: ReadonlyArray<Lasting<Carried> & InRoomOf>,
    ear: Pose,
    now: number,
  ) => void;
};

/** A sound as last told of, made ahead of its time, and what it sounds from once it has begun. */
type Known = {
  sound: Lasting<Carried> & InRoomOf;
  making: Rendering;
  from: Follower<'it'> | null;
};

/** Seconds a sound cut short takes to go. */
const CUT = 0.1;

/** Has sounds made at `rate` between frames, and heard through `scape`. */
export function lastingHeard(scape: Following, rate: number): Lingering {
  const works = piecework();
  const known = new Map<string, Known>();
  return {
    hear: (told, ear, now) => {
      for (const sound of told) {
        const { id, room, sinceEpoch, seconds } = sound;
        const key = `${id}/${String(sinceEpoch)}`;
        const one = known.get(key);
        if (one !== undefined) one.sound = sound;
        else if (room.n === ear.n && now <= sinceEpoch + seconds) {
          const making = sound.made(rate);
          known.set(key, { sound, making, from: null });
          works.add(making);
        }
      }
      for (const [key, one] of known) {
        const { sound, making } = one;
        const { cue, room, source, loudness, sinceEpoch, seconds, muffledAt } =
          sound;
        const into = now - sinceEpoch;
        if (into > seconds) {
          one.from?.letGo(CUT);
          known.delete(key);
          continue;
        }
        if (into < 0 || !isWhole(making)) continue;
        if (one.from === null) {
          one.from = scape.follow(['it']);
          one.from?.play('it', making, { into });
        }
        const reach = reachOf(plantedWalls, ear, { room, at: source });
        const placed = placedFrom(reach);
        one.from?.place({
          ...placed,
          dulledAt: Math.min(placed.dulledAt, muffledAt),
          levels: { it: loudness * levelAt(LAWS[cue], reach) },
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
