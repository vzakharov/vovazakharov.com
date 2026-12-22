/** Moments of races, drawn in a paper's colours. Runs in a browser, which `shoot-tsim.ts` opens. */

import { pick } from '@/kernel/shared/lib/collections';
import type { Named } from '@/kernel/shared/typings';

import {
  advance,
  COLUMNS,
  frameOf,
  type Lettering,
  newRace,
  paintRace,
  PALETTES,
  play,
  type Race,
} from '@/tsim-demo/entities/race';

/** A picture in each colour scheme. */
type Schemes = { light: string; dark: string };

/** A still's name, and its PNGs as data URLs. */
export type Still = Named & Schemes;

/**
 * A moment to wait for in race `number`, one of the races the bot comes to a clear
 * example in, and the size of its picture in pixels. */
type Shot = Named & {
  number: string;
  /** Where the bot heads. */
  taste: 'busiest' | 'any';
  size: readonly [across: number, fullHeight: number];
  /** From one layer to the next, where the game's own distance is not wanted. */
  layer?: number;
  moment: (race: Race) => boolean;
};

const midwire = ({ you }: Race): boolean => you.along > 0.42 && you.along < 0.5;

/** How far ahead of you the other racer is, in layers. */
const lead = ({ you, friend }: Race): number =>
  friend.column + friend.along - you.column - you.along;

/** The ring you are waiting at, in shares of full, or 0 while you ride. */
const filling = ({ you, rings }: Race): number =>
  you.waited > 0
    ? (rings.get(you.column + 1)?.[you.wire.target]?.fullness ?? 0)
    : 0;

const caught = ({ spikes, you }: Race): number =>
  spikes.filter(({ caughtBy }) => caughtBy === you).length;

const SHOTS: readonly Shot[] = [
  {
    name: 'track',
    number: '11',
    taste: 'any',
    size: [900, 420],
    layer: 235,
    moment: (race) =>
      race.you.column > 2 &&
      midwire(race) &&
      lead(race) > 0.5 &&
      lead(race) < 3,
  },
  {
    name: 'waiting',
    number: '1',
    taste: 'busiest',
    size: [420, 330],
    moment: (race) => race.you.waited > 0.4 && filling(race) > 0.45,
  },
  {
    name: 'wake',
    number: '6',
    taste: 'any',
    size: [420, 330],
    moment: (race) =>
      caught(race) > 1 && race.you.leap > 0.08 && race.you.along > 0.55,
  },
  {
    name: 'words',
    number: '1',
    taste: 'busiest',
    size: [900, 420],
    layer: 390,
    moment: (race) => race.you.column === COLUMNS - 2 && midwire(race),
  },
];

/** The page's own frame rate is no part of a still, so the steps are its usual size. */
const STEP = 1 / 60;
/** How long a race gets to reach its moment, in seconds of its own time. */
const LONGEST = 240;
/** Pixels of the picture to a pixel of the track. */
const SHARP = 2;

const SAYS: Lettering = {
  you: 'you',
  friend: 'the other racer',
  layer: 'layer',
  waiting: '',
  goBack: '',
  fullStop: 'full stop',
  comma: 'comma',
};

function reached({
  name,
  number,
  taste,
  size: [across, fullHeight],
  layer,
  moment,
}: Shot): Race {
  const frame = frameOf(across, fullHeight, 34, fullHeight - 92);
  const race = newRace(
    layer === undefined ? frame : { ...frame, layer },
    number,
  );
  race.phase = 'on';
  for (let past = 0; past < LONGEST; past += STEP) {
    play(race, taste);
    advance(race, STEP);
    if (moment(race)) return race;
  }
  throw new Error(`Race ${number} never comes to “${name}”`);
}

function drawn(race: Race, scheme: keyof Schemes, font: string): string {
  const { across, fullHeight } = race.view;
  const canvas = document.createElement('canvas');
  canvas.width = across * SHARP;
  canvas.height = fullHeight * SHARP;
  const brush = canvas.getContext('2d');
  if (!brush) throw new Error('This browser has no 2D canvas');
  brush.scale(SHARP, SHARP);
  paintRace(brush, race, {
    palette: PALETTES[`paper-${scheme}`],
    fog: null,
    wordFont: font,
    labelFont: font,
    numbersAt: 12,
    progressAt: null,
    says: SAYS,
  });
  return canvas.toDataURL('image/png');
}

/** Every still, its lettering set in the families the page has loaded. */
export const takeStills = (font: string): Still[] =>
  SHOTS.map((shot) => {
    const race = reached(shot);
    return {
      ...pick(shot, 'name'),
      light: drawn(race, 'light', font),
      dark: drawn(race, 'dark', font),
    };
  });
