import { clamp } from '@/scene/shared/lib/ease';

import { uttering } from '@/sound/shared/speech';

import type { Vec3 } from '@/cube/entities/world';
import type { Stay } from '@/cube/features/creatures';

import { type Cried, type LastingAct, secondOf } from '../../../scene';
import { offPaper, placedAs } from '../../figure';
import {
  COUNTS,
  MIRRORS,
  nobodysNight,
  OFFERS,
  type Round,
  type Stretch,
  WEARS,
} from '../../night';
import { CLIMBING, type Saying, spokenBy } from '../../speech';
import type { Followed } from './hairs';
import { followedIn, wayOutIn } from './outing';

/** Eleven hairs and two sticks going over a floor: how often that is heard, and how loud. */
const PATTERS = { every: 0.47, loud: 0.16 };

/** What is heard of each thing it does, by the seconds into that. */
const SOUNDS: Record<Exclude<Stretch['does'], 'walk'>, readonly Cried[]> = {
  wear: [
    ['patter', WEARS.turns.from + 0.3, 0.2],
    ['patter', WEARS.turns.from + 1, 0.2],
    ['creak', WEARS.rises.from + 0.1, 0.35],
    ['thud', WEARS.leans.to - 0.05, 0.4],
    ['rustle', WEARS.tucks.from, 0.3],
    ['creak', WEARS.droops - 0.1, 0.35],
    ['scrape', WEARS.slides.from + 0.5, 0.4],
    ['thud', WEARS.slides.to - 0.05, 0.6],
    ['patter', WEARS.sheds.from + 1, 0.25],
    ['patter', WEARS.sheds.from + 2.4, 0.25],
    ['patter', WEARS.sheds.from + 3.8, 0.25],
    ['creak', WEARS.gets_up.from, 0.3],
  ],
  offer: [
    ['patter', OFFERS.turns.from + 0.5, 0.2],
    ['patter', OFFERS.turns.from + 1.4, 0.2],
    ['creak', OFFERS.rises.from + 0.2, 0.4],
    ['creak', OFFERS.sinks.from + 0.2, 0.35],
    ['patter', OFFERS.turns_back.from + 0.6, 0.2],
    ['patter', OFFERS.turns_back.from + 1.5, 0.2],
  ],
  count: [['scrape', COUNTS.rejoins + 0.9, 0.2]],
  mirror: [
    ['creak', MIRRORS.rises.from + 0.2, 0.35],
    ['creak', MIRRORS.sinks.from + 0.2, 0.3],
  ],
};

/** What is heard of its climb, by the seconds into that. */
const HEARD_CLIMBING: readonly Cried[] = [
  ['rustle', 2, 0.45],
  ['knock', 4.2, 0.3],
  ['knock', 6.7, 0.3],
  ['rustle', 7.6, 0.4],
  ['rustle', 9.7, 0.45],
  ['rustle', 12.2, 0.45],
  ['rustle', 14.6, 0.35],
  ['knock', 18.4, 0.25],
  ['knock', 19.6, 0.25],
  ['pop', 21.3, 0.35],
  ['knock', 24, 0.25],
  ['knock', 25, 0.25],
  ['pop', 28.5, 0.3],
  ['patter', 33.6, 0.25],
  ['patter', 35.3, 0.25],
  ['patter', 37, 0.25],
  ['knock', 41.7, 0.2],
  ['patter', 43.2, 0.25],
  ['knock', 45.5, 0.35],
  ['knock', 46.2, 0.35],
  ...Array.from(
    { length: 13 },
    (_, nth): Cried => ['patter', 47.3 + nth * PATTERS.every, PATTERS.loud],
  ),
];

/** Everything it is heard doing in a room, by when. */
export const heardDoing = ({ spells }: Round): Cried[] =>
  spells.flatMap((stretch) => {
    const { does, from, to } = stretch;
    return does === 'walk'
      ? Array.from(
          { length: Math.floor((to - from - 1) / PATTERS.every) },
          (_, nth): Cried => [
            'patter',
            from + 0.5 + nth * PATTERS.every,
            PATTERS.loud,
          ],
        )
      : SOUNDS[does].map(
          ([cue, after, loud]): Cried => [cue, from + after, loud],
        );
  });

/** Climbing out at dusk, and at dawn, the night `lasts` so long, back in. */
export const heardClimbing = (lasts: number): Cried[] => [
  ...HEARD_CLIMBING,
  ...HEARD_CLIMBING.map(
    ([cue, at, loud]): Cried => [cue, lasts - at - 0.2, loud],
  ),
];

/** What it says as it climbs out, and before it goes back in, by when. */
const climbSaid = (lasts: number): Saying[] =>
  (
    [
      [32.5, 'wakes'],
      [35.2, 'wonders'],
      [40, 'calls'],
      [lasts - 42.5, 'leaves'],
    ] as const
  ).map(([at, on]) => ({ at, text: CLIMBING[on], as: null }));

/** Everything it says in a stay of a night that `lasts` so long, in order. */
export function saidIn(
  { enters, leaves }: Stay,
  { spells }: Round,
  lasts: number,
): Saying[] {
  const climb = climbSaid(lasts);
  return [
    ...(enters === null ? climb.filter(({ at }) => at < lasts / 2) : []),
    ...spells.flatMap(({ says }) => says),
    ...(leaves === null ? climb.filter(({ at }) => at > lasts / 2) : []),
  ];
}

/** Where its mouth is. */
const MOUTH = offPaper({ x: 335, y: 559 }, 70);
export const mouthOf = ({ postureAt }: Followed, t: number): Vec3 =>
  placedAs(postureAt(t).held)(MOUTH);

/** How loud it speaks, 1 being beside the ear, and how many seconds ahead of a word that is told of. */
const SPEAKS_AT = 0.85;
const AHEAD = 8;

/** Whatever it is saying, or is about to. */
export const nobodyHeard: LastingAct = (scene) => {
  const { creature, night, stays, sinceDusk: since, untilDawn: left } = scene;
  const { settingOf } = scene;
  const lasts = since + left;
  const { planned, roundOf } = nobodysNight(creature, night, stays);
  return planned.flatMap(({ during: stay }) => {
    const { room, from, to } = stay;
    const isOn = since > from - AHEAD && since < to;
    const setting = isOn ? settingOf(room) : null;
    if (setting === null) return [];
    const round = roundOf(stay, setting);
    const way = wayOutIn(scene, stay);
    return saidIn(stay, round, lasts).flatMap((saying) => {
      const { at } = saying;
      if (since <= at - AHEAD) return [];
      const { line, voice, lips } = spokenBy(saying);
      const { seconds } = lips;
      if (since >= at + seconds) return [];
      const followed = followedIn(stay, round, scene, lasts, way);
      return [
        {
          id: `nobody-in-it/${String(night)}/${at.toFixed(2)}`,
          cue: 'voice' as const,
          room,
          source: mouthOf(followed, clamp(since, at, at + seconds)),
          loudness: SPEAKS_AT,
          sinceEpoch: secondOf(scene, at),
          seconds,
          made: (rate: number) => uttering(line, voice, rate),
          muffledAt: Infinity,
        },
      ];
    });
  });
};
