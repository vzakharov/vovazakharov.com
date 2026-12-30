import type { Creature, Stay } from '@/cube/features/creatures';
import { pinSpotIn } from '@/cube/features/decor';
import {
  beatsOf,
  type Song,
  songsOf,
  type WithBeats,
  type WithSongs,
} from '@/cube/widgets/jukebox';

import { eachNight, type WithRounds } from '../../../scene';
import { homeIn, type Pace, type Part, type Round, roundIn } from '../../round';
import { programme } from './programme';

/** One night of them: its songs, the beats they dance to, and each room of it as it is gone about. */
export type Night = Pace & WithSongs & WithBeats & WithRounds<Round>;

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
const songsIn = (night: number, stays: readonly Stay[]): Song[] =>
  songsOf(slotsOf(stays), String(night));

export const dancersNight = eachNight(
  ({ climbTakes, strolls }: Creature, night, stays) => {
    const songs = songsIn(night, stays);
    const beats = beatsOf(songs);
    const would = programme(night, stays);
    const { speed, trails } = strolls ?? AT_HOME;
    const pace: Pace = { speed, lags: trails / speed };
    const lasts = stays.at(-1)?.to ?? 1;
    return [
      { ...pace, songs, beats },
      (setting, nth): Round => {
        const [visit, spot] = [stays[nth], pinSpotIn(setting)];
        if (visit === undefined) throw new Error('A stay of another night');
        return roundIn(
          {
            visit,
            setting,
            night,
            nthOfNight: nth,
            would: would[nth] ?? [],
            nightSpent: visit.from / lasts,
            beats,
            home: spot === null ? null : homeIn(setting, spot),
            climbTakes,
          },
          pace,
        );
      },
    ];
  },
);

/** The part of a round that `t` falls in. */
export function partAt({ bill }: Round, t: number): Part {
  const found = bill.findLast(({ from }) => t >= from) ?? bill[0];
  if (found === undefined) throw new Error('A room with nothing done in it');
  return found;
}
