import { plantedWord } from '@/cube/entities/world';
import { type Running, tapLasts, tapRunning } from '@/cube/features/sound';

import { type Cried, type LastingAct, secondOf } from '../../../scene';
import { soundsOf } from '../../acts';
import { catsNight, FILLING, type Round, stretchAt } from '../../night';
import { CLIMB_SOUNDS } from './climb';

/** Everything it is heard doing in a room, by when. */
export const doingHeard = ({ stretches }: Round): Cried[] =>
  stretches.flatMap(({ does, from }) =>
    does === 'walk'
      ? []
      : soundsOf(does).map(
          ([cue, after, loud]): Cried => [cue, from + after, loud],
        ),
  );

/** Climbing out at dusk, and at dawn, the night `lasts` so long, back in. */
export const climbHeard = (lasts: number): Cried[] => [
  ...CLIMB_SOUNDS,
  ...CLIMB_SOUNDS.map(
    ([cue, at, loud]): Cried => [cue, lasts - at - 0.2, loud],
  ),
];

/** What the tap it fills the mug at does, by the seconds that is open. */
const RUNNING: Running = {
  brims: FILLING.brims - FILLING.opens,
  over: FILLING.over - FILLING.opens,
  shuts: FILLING.shuts - FILLING.opens,
  still: FILLING.still - FILLING.opens,
};
const RUNS_FOR = tapLasts(RUNNING);

/** How loud it runs, 1 being beside the ear. */
const RUNS_AT = 0.9;

/** How many seconds before a tap is opened it is told of, and the rate its sound is made at. */
const AHEAD = 8;
const TAP_RATE = 22_050;

/** The tap it is filling the mug at, or is about to: water into a basin, and over that into the mug. */
export const tapHeard: LastingAct = (scene) => {
  const { creature, night, stays, sinceDusk: since, settingOf } = scene;
  const { planned, roundOf } = catsNight(creature, night, stays);
  return planned.flatMap(({ during: stay, deeds }) => {
    const { room } = stay;
    return deeds.flatMap(({ does, from, inOrder }) => {
      const opens = from + FILLING.opens;
      const isOn = since > opens - AHEAD && since < opens + RUNS_FOR;
      const setting = does === 'fill' && isOn ? settingOf(room) : null;
      if (setting === null) return [];
      const stretch = stretchAt(roundOf(stay, setting), from + 1);
      if (stretch.does !== 'fill') throw new Error('A mug filled nowhere');
      const { at, facing, spout } = stretch.basin;
      const id = `cat-in-a-mug/tap/${String(night)}/${String(inOrder)}`;
      return [
        {
          id,
          cue: 'water',
          room,
          source: [
            at.u + facing.u * spout.offWall,
            spout.highUp,
            at.v + facing.v * spout.offWall,
          ],
          loudness: RUNS_AT,
          sinceEpoch: secondOf(scene, opens),
          seconds: RUNS_FOR,
          made: (rate) =>
            tapRunning(RUNNING, plantedWord(id), Math.min(rate, TAP_RATE)),
          muffledAt: Infinity,
        },
      ];
    });
  });
};
