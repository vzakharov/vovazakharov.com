import { keptIn } from '@/kernel/shared/cache';
import { pick } from '@/kernel/shared/lib/collections';

import { plantedWord } from '@/cube/entities/world';
import type { Creature } from '@/cube/features/creatures';
import { waterMoved } from '@/cube/features/sound';

import { type Cried, type LastingAct, secondOf } from '../../../scene';
import { DRESSES, FLOPS, SIPS, SPILLS, TOE_TRIES, UNDRESSES } from '../../acts';
import { FREE, leaving, SHOE_HAULS, SHOE_LANDS, TAIL_TUGS } from '../../climb';
import { fishsNight, FLOODS, type Round, type Stretch } from '../../night';
import { BREATHES, type Print } from '../../water';

/** How loud a step of it is, 1 being beside the ear. */
const STEPS_AT = 0.34;

const DIP_SOUNDS: readonly Cried[] = [
  ['rustle', 2.4, 0.14],
  ['slop', TOE_TRIES.out + 0.2, 0.22],
  ['gasp', TOE_TRIES.tries + 1.6, 0.3],
  ['gasp', TOE_TRIES.tries + 3.6, 0.34],
  ['patter', 13.6, 0.24],
  ['patter', 14.2, 0.28],
  ['squelch', 18.8, 0.4],
  ['rustle', 21.4, 0.14],
];

/** What it is heard doing where it stands, by seconds from when it begins. */
const SOUNDS: Record<
  Exclude<Stretch['does'], 'walk' | 'flood'>,
  readonly Cried[]
> = {
  sip: [
    ['gasp', 0.5, 0.4],
    ['gasp', 2, 0.34],
    ['glug', SIPS.from + 0.3, 0.42],
    ['glug', SIPS.from + 1.9, 0.38],
    ['squelch', 8.3, 0.34],
  ],
  dip: DIP_SOUNDS,
  spill: [
    ['squelch', SPILLS.treads, 0.4],
    ['slop', SPILLS.treads + 0.45, 0.8],
    ['gasp', 6.4, 0.36],
    ['glug', SPILLS.sucks + 0.4, 0.4],
    ['glug', SPILLS.sucks + 2.5, 0.42],
    ['glug', SPILLS.sucks + 4.7, 0.4],
    ['slop', SPILLS.spits + 0.2, 0.32],
    ['slop', SPILLS.spits + 1.1, 0.26],
    ['rustle', SPILLS.ties + 1.5, 0.14],
    ['squelch', 36.3, 0.36],
  ],
  flop: [
    ['gasp', 0.5, 0.4],
    ['thud', FLOPS.down, 0.5],
    ['slop', FLOPS.down + 0.06, 0.26],
    ...FLOPS.claps.map(
      (at, nth): Cried => ['squelch', at, 0.34 + 0.05 * (nth % 2)],
    ),
    ['gasp', 9.2, 0.42],
    ['gasp', 10.4, 0.36],
    ['gasp', 13.4, 0.32],
    ['squelch', FLOPS.up, 0.36],
  ],
};

/** What is heard of a flood that `lasts` so long besides the water of it. */
function floodHeard(lasts: number): Cried[] {
  const { swims, back } = FLOODS;
  const breaths = Math.floor((lasts - back - swims) / BREATHES);
  return [
    ...DIP_SOUNDS.filter(([, at]) => at < UNDRESSES.knows),
    ['glug', UNDRESSES.knows + 0.3, 0.4],
    ['squelch', UNDRESSES.down, 0.3],
    ['rustle', UNDRESSES.opens + 2.4, 0.14],
    ['slop', UNDRESSES.out + 0.2, 0.22],
    ...Array.from(
      { length: breaths },
      (_, nth): Cried => [
        'glug',
        swims - 6 + BREATHES * nth,
        nth % 2 === 0 ? 0.24 : 0.16,
      ],
    ),
    ['gasp', lasts - 30, 0.3],
    ['gasp', lasts - 26.5, 0.34],
    ['squelch', lasts - DRESSES.front, 0.4],
    ['squelch', lasts - DRESSES.back, 0.4],
    ['rustle', lasts - DRESSES.ties + 2.2, 0.14],
    ['rustle', lasts - DRESSES.tiesBack + 2.2, 0.14],
  ];
}

const known = new WeakMap<Round, readonly Cried[]>();

/** Everything it is heard doing in a room, by when, the `steps` it takes there among it. */
export const heardOf = (
  round: Round,
  steps: readonly Print[],
): readonly Cried[] =>
  keptIn(known, round, () => [
    ...steps.map(({ putDownAt: lands }): Cried => ['squelch', lands, STEPS_AT]),
    ...round.course.flatMap(({ does, from, to }) =>
      does === 'walk'
        ? []
        : (does === 'flood' ? floodHeard(to - from) : SOUNDS[does]).map(
            ([cue, at, loud]): Cried => [cue, from + at, loud],
          ),
    ),
  ]);

/** Climbing out at dusk, and at dawn, the night `lasts` so long, back in. */
export function climbHeard(creature: Creature, lasts: number): Cried[] {
  const { front, back, crown, body } = leaving(creature);
  const hauled = ([leg, home]: readonly ['front' | 'back', number]) =>
    [0, 1, 2, 3].map(
      (nth): Cried => [
        'creak',
        lasts - SHOE_HAULS[leg] + (nth * (SHOE_HAULS[leg] - home)) / 4,
        0.16,
      ],
    );
  return [
    ['rustle', front - 0.4, 0.36],
    ['thud', front + SHOE_LANDS, 0.5],
    ['slop', front + SHOE_LANDS + 0.05, 0.6],
    ['rustle', back - 0.4, 0.36],
    ['thud', back + SHOE_LANDS, 0.5],
    ['slop', back + SHOE_LANDS + 0.05, 0.6],
    ...[0, 1, 2, 3].map((nth): Cried => ['squelch', 10.4 + 0.95 * nth, 0.34]),
    ['pop', crown, 0.14],
    ['rustle', body - 0.2, 0.4],
    ['gasp', body + 0.9, 0.34],
    ...TAIL_TUGS.map((at, nth): Cried => ['rustle', at, 0.26 + 0.08 * nth]),
    ['pop', FREE, 0.3],
    ['glug', 29, 0.34],
    ['glug', 30.4, 0.4],
    ['glug', 31.8, 0.46],
    ['gasp', lasts - 34, 0.36],
    ['glug', lasts - 29.6, 0.44],
    ['glug', lasts - 28, 0.36],
    ['rustle', lasts - 24.6, 0.3],
    ['rustle', lasts - 21, 0.3],
    ['squelch', lasts - 16.4, 0.26],
    ['squelch', lasts - 14.6, 0.26],
    ...hauled(['back', back]),
    ...hauled(['front', front]),
    ['slop', lasts - back - 1.1, 0.2],
    ['slop', lasts - front - 1.1, 0.2],
  ];
}

/** Which way the water of a flood goes, and the seconds of that, from its beginning or its end, it goes in. */
const MOVES = [
  {
    way: 'out',
    begins: (_: number) => FLOODS.runs,
    seconds: FLOODS.full - FLOODS.runs,
  },
  {
    way: 'in',
    begins: (lasts: number) => lasts - FLOODS.ebbs,
    seconds: FLOODS.ebbs - FLOODS.dry,
  },
] as const;

/** How loud that is, 1 being beside the ear; how high up it is heard from, in room sides; how many seconds before it begins it is told of; and the rate it is made at. */
const MOVES_AT = 1;
const HEARD_UP = 0.06;
const AHEAD = 8;
const WATER_RATE = 22_050;

/** The water of a flood on its way out of its shoes, or back into them. */
export const floodsHeard: LastingAct = (scene) => {
  const { creature, night, stays, sinceDusk: since, settingOf } = scene;
  const { planned, roundOf } = fishsNight(creature, night, stays);
  return planned.flatMap(({ during: stay, deeds }) =>
    deeds.flatMap(({ does, from, to, inOrder }) => {
      if (does !== 'flood') return [];
      return MOVES.flatMap(({ way, begins, seconds }) => {
        const at = from + begins(to - from);
        const isOn = since > at - AHEAD && since < at + seconds;
        const setting = isOn ? settingOf(stay.room) : null;
        if (setting === null) return [];
        const flooded = roundOf(stay, setting).course.find(
          (stretch) => stretch.does === 'flood',
        );
        if (flooded?.does !== 'flood') throw new Error('A flood nowhere');
        const { u, v } = flooded.spot.at;
        const id = `fish-in-shoes/${way}/${String(night)}/${String(inOrder)}`;
        return [
          {
            id,
            cue: 'water' as const,
            ...pick(stay, 'room'),
            source: [u, HEARD_UP, v] as const,
            loudness: MOVES_AT,
            sinceEpoch: secondOf(scene, at),
            seconds,
            made: (rate: number) =>
              waterMoved(
                { way, seconds },
                plantedWord(id),
                Math.min(rate, WATER_RATE),
              ),
            muffledAt: Infinity,
          },
        ];
      });
    }),
  );
};
