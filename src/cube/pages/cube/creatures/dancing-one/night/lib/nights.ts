import type { Setting } from '@/cube/entities/world';
import type { Creature, Stay } from '@/cube/features/creatures';
import { pinSpotIn } from '@/cube/features/decor';
import {
  beatsOf,
  type Song,
  songsOf,
  type WithBeats,
  type WithSongs,
} from '@/cube/widgets/jukebox';

import { homeIn, type Pace, type Part, type Round, roundIn } from '../../round';
import { programme } from './programme';

/** One night of them: its songs, the beats they dance to, and each room of it as it is gone about once somebody sees that room. */
export type Night = Pace &
  WithSongs &
  WithBeats & {
    /** `setting` is the room of `stay`, which is one no slab has a hole in: found once, whoever has that room. */
    goneAbout: (stay: Stay, setting: Setting) => Round;
  };

/** The way they go where they never go anywhere. */
const AT_HOME = { speed: 0.07, trails: 0 };

/** The stretches of a night a song may not run over the end of, one to each room they stay in, the way there with it. */
function slotsOf(stays: readonly Stay[]) {
  const errands = stays.filter(({ isErrand }) => isErrand);
  return errands.map(({ to }, nth) => ({
    from: errands[nth - 1]?.to ?? 0,
    to,
  }));
}

/** The songs of the night whose `stays` those are. */
export const songsIn = (night: number, stays: readonly Stay[]): Song[] =>
  songsOf(slotsOf(stays), String(night));

const nights = new WeakMap<readonly Stay[], Night>();

/** The night whose `stays` these are, the same one for as long as they are asked about. */
export function nightOf(
  { climbTakes, strolls }: Creature,
  night: number,
  stays: readonly Stay[],
): Night {
  const known = nights.get(stays);
  if (known !== undefined) return known;
  const songs = songsIn(night, stays);
  const beats = beatsOf(songs);
  const would = programme(night, stays);
  const { speed, trails } = strolls ?? AT_HOME;
  const pace = { speed, lags: trails / speed };
  const lasts = stays.at(-1)?.to ?? 1;
  const rounds = new Map<Stay, Round>();
  const made: Night = {
    ...pace,
    songs,
    beats,
    goneAbout: (stay, setting) => {
      const found = rounds.get(stay);
      if (found !== undefined) return found;
      const nthOfNight = stays.indexOf(stay);
      if (nthOfNight === -1) throw new Error('A stay of another night');
      const spot = pinSpotIn(setting);
      const round = roundIn(
        {
          visit: stay,
          setting,
          night,
          nthOfNight,
          would: would[nthOfNight] ?? [],
          nightSpent: stay.from / lasts,
          beats,
          home: spot === null ? null : homeIn(setting, spot),
          climbTakes,
        },
        pace,
      );
      rounds.set(stay, round);
      return round;
    },
  };
  nights.set(stays, made);
  return made;
}

/** The part of a round that `t` falls in. */
export function partAt({ bill }: Round, t: number): Part {
  const found = bill.findLast(({ from }) => t >= from) ?? bill[0];
  if (found === undefined) throw new Error('A room with nothing done in it');
  return found;
}
