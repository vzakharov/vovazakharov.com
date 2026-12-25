import { pick } from '@/kernel/shared/lib/collections';

import type { Rolls } from '@/arcade/shared/rolls';

import type { Stepped } from '../../steps';
import { type BassName, type Dress, DRESSES } from '../config/kinds';
import type { Temper } from '../config/modes';
import { FORMS, LEAVINGS, TELLINGS } from '../config/plans';
import { isSound, pitchAt } from '../lib/scale';
import { bassOf } from './bass';
import { type Beat, beatOf, drummed } from './beat';
import { hardship } from './critic';
import { dressed } from './dress';
import { chordsOf } from './harmony';
import { graced, melodyOf } from './melody';
import { drawn, type Line, type Motif } from './motif';
import {
  type Bars,
  type Ground,
  type Note,
  type Pace,
  type Passage,
  sung,
} from './note';
import { barOf, paletteOf, stepsOf } from './rhythm';

/** The kinds of score that are a tune, whole or in part. */
export type TuneKind = 'tune' | 'groove' | 'round' | 'drift';

/** A tune's two halves, before anything is set under them. */
type Theme = Record<'tells' | 'leaves', Bars & { line: Line }> & {
  motif: Motif;
};

/** How many themes are tried for each that is kept. */
const TRIES = 16;

/** The degree a tune keeps about. */
const ABOUT = 3;

/** The longest a loop may take to come round, in seconds. */
const LONGEST = 88;

const joined = (one: readonly number[], other: readonly number[]): number[] => [
  ...one,
  ...other,
];

function themeOf(
  { scale, metre }: Ground,
  kind: TuneKind,
  busy: number,
  rolls: Rolls,
): Theme {
  const leans = rolls.among('leans', [0, 0.1, 0.25, 0.4]);
  const palette = paletteOf(rolls.under('palette'), busy);
  const bar = (name: string) => barOf(metre, palette, rolls.under(name), leans);
  const spans = bar('says');
  const motif = {
    says: drawn(spans, rolls.under('says')),
    answers: drawn(
      rolls.happens('answers alike', 0.5) ? spans : bar('answers'),
      rolls.under('answers'),
    ),
  };
  const away = [3, 5, 2, 4].filter((root) => isSound(scale, root));
  const from = away.length === 0 ? 0 : rolls.among('away', away);
  const four = (name: string, first: number, rest: 'home' | 'open') =>
    chordsOf(scale, 4, { opensOn: first, rest }, rolls.under(name));
  // A round's halves lie over each other, so they are on the same chords.
  const homeward = four('homeward', 0, 'home');
  const tells = joined(
    kind === 'round' ? homeward : four('outward', 0, 'open'),
    homeward,
  );
  const outer = four('leaving', from, 'open');
  const leaves = joined(
    outer,
    kind === 'round' ? outer : four('returning', from, 'open'),
  );
  const sungOver = (
    chords: readonly number[],
    plan: Parameters<typeof melodyOf>[1],
  ) => {
    const bars = { scale, metre, chords };
    return { ...bars, line: melodyOf(motif, plan, bars, ABOUT) };
  };
  return {
    motif,
    tells: sungOver(tells, rolls.among('telling', Object.values(TELLINGS))),
    leaves: sungOver(leaves, rolls.among('leaving', Object.values(LEAVINGS))),
  };
}

/** The theme easiest to sing back of a few by dice. */
function* bestTheme(
  ground: Ground,
  kind: TuneKind,
  busy: number,
  rolls: Rolls,
): Stepped<Theme> {
  const bar = stepsOf(ground.metre);
  const tried = (n: number) =>
    themeOf(ground, kind, busy, rolls.under(`try/${String(n)}`));
  const hardOf = ({ tells, leaves }: Theme): number =>
    hardship(tells.line, ground.scale, bar) +
    0.6 * hardship(leaves.line, ground.scale, bar);
  let best = tried(0);
  let least = hardOf(best);
  for (let n = 1; n < TRIES; n += 1) {
    const theme = tried(n);
    const hard = hardOf(theme);
    if (hard < least) [best, least] = [theme, hard];
    if (n % 2 === 1) yield;
  }
  return best;
}

/** What is set under a tune, and how it changes from one half to the other. */
type Setting = {
  dresses: readonly Dress[];
  basses: readonly BassName[];
  beat: Beat | null;
};

function settingOf(
  kind: TuneKind,
  { metre }: Ground,
  temper: Temper,
  rolls: Rolls,
): Setting {
  if (kind === 'drift') {
    return {
      dresses: rolls.shuffled('dresses', ['echo', 'counter', 'echo', 'roll']),
      basses: ['held', 'halves'],
      beat: null,
    };
  }
  const basses = rolls.shuffled<BassName>(
    'basses',
    kind === 'groove'
      ? ['octaves', 'gallop', 'broken', 'bounce', 'pulse']
      : [
          'pulse',
          'octaves',
          'fifths',
          'gallop',
          'walk',
          'broken',
          'bounce',
          'halves',
        ],
  );
  const busy = 0.4 + 0.5 * temper.haste - 0.3 * temper.calm;
  const isDrummed = rolls.happens('drums', kind === 'groove' ? 1 : 0.85);
  return {
    dresses: rolls.shuffled(
      'dresses',
      kind === 'groove'
        ? (['stabs', 'roll', 'none'] as const)
        : DRESSES.filter((dress) => dress !== 'none'),
    ),
    basses,
    beat: isDrummed ? beatOf(metre, rolls.under('beat'), busy) : null,
  };
}

/** How busy a tune is, from 0 to 1. */
const busyOf = (kind: TuneKind, { haste, calm }: Temper, rolls: Rolls) =>
  kind === 'drift'
    ? 0.05
    : 0.25 + 0.4 * haste - 0.15 * calm + 0.25 * rolls.share('busy');

/** What a score is made out of, and its parts in the order they go round. */
export type Material = { motif: Motif; loop: readonly Passage[] };

/** A tune by dice. */
export function* tuneOf(
  kind: TuneKind,
  ground: Ground & { pace: Pace },
  temper: Temper,
  rolls: Rolls,
): Stepped<Material> {
  const { scale, metre, pace } = ground;
  const busy = busyOf(kind, temper, rolls);
  const theme = yield* bestTheme(ground, kind, busy, rolls);
  const setting = settingOf(kind, ground, temper, rolls.under('setting'));
  const steps = 8 * stepsOf(metre);

  const passage = (mark: string, nth: number): Passage => {
    const isAway = mark.startsWith('B');
    const isAgain = mark.endsWith("'");
    const { line: plain, ...bars } = isAway ? theme.leaves : theme.tells;
    const line = isAgain ? graced(plain, scale, rolls.under('graces')) : plain;
    // A groove only says something in the second half of every four bars.
    const heard =
      kind === 'groove'
        ? line.filter(({ onset: at }) => at % (steps / 2) >= steps / 4)
        : line;
    const dress = setting.dresses[isAway ? 1 : isAgain ? 2 : 0] ?? 'none';
    const notes: Note[] = heard.map((tone) =>
      sung('lead', tone, pitchAt(scale, tone.scaleDegree)),
    );
    const under: Note[] =
      kind === 'round'
        ? line.map(({ onset: at, stepsLong, scaleDegree }) =>
            sung(
              'chord',
              { onset: (at + steps / 2) % steps, stepsLong },
              pitchAt(scale, scaleDegree - 7),
              { loudShare: 0.7 },
            ),
          )
        : dressed(dress, line, bars, rolls.under(`dress/${String(nth)}`));
    const bass = setting.basses[isAway ? 1 : 0] ?? 'pulse';
    return {
      stepCount: steps,
      tempo: pace,
      notes: [
        ...notes,
        ...under,
        ...bassOf(bass, bars),
        ...(setting.beat === null ? [] : drummed(setting.beat, metre, 8)),
      ],
    };
  };

  const seconds = steps * pace.easy;
  const fitting = FORMS.filter(([marks]) => marks.length * seconds <= LONGEST);
  const marks =
    fitting.length === 0 ? ['A', "A'"] : rolls.weighed('form', fitting);
  return {
    ...pick(theme, 'motif'),
    loop: marks.map((mark, nth) => passage(mark, nth)),
  };
}
