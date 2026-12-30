import { type Rolls, rollsOf } from '@/arcade/shared/rolls';
import { finished } from '@/arcade/shared/steps';
import {
  bestTheme,
  graced,
  MODES,
  type Scale,
  stepsOf,
  type Theme,
} from '@/arcade/entities/theme';

import type { Part } from '../../band';
import { type Groove, GROOVES } from '../../grooves';
import {
  HARMONIES,
  type Harmony,
  metreOf,
  type Section,
  type Song,
} from '../../songs';
import { type Bars, penOf, type Written } from './bars';
import { rootsBy } from './chords';
import { drummed } from './drums';
import { seconded, sung } from './tune';
import { answered, bassed, comped, padded } from './under';

/** Who is playing in a stretch of a song. */
type Playing = Partial<Record<Part | 'drums' | 'more', boolean>>;

/** The ways a song opens, by who is there from its first bar; the rest come in halfway. */
const OPENERS: readonly Playing[] = [
  { drums: true, comp: true },
  { comp: true },
  { drums: true, bass: true },
  { bass: true, comp: true },
  { pad: true, comp: true },
  { drums: true, more: true },
];

/** The ways it breaks, by who is left. */
const BREAKS: readonly Playing[] = [
  { drums: true, bass: true, more: true },
  { pad: true, lead: true },
  { comp: true, answer: true, bass: true },
  { drums: true, more: true, comp: true },
  { bass: true, lead: true, drums: true },
];

const EVERYBODY = { drums: true, bass: true, comp: true } as const;

function playingIn({ tells, crowd }: Section, rolls: Rolls): Playing {
  switch (tells) {
    case 'opens': {
      return rolls.among('opening', OPENERS);
    }
    case 'breaks': {
      return rolls.among('break', BREAKS);
    }
    case 'closes': {
      return { ...EVERYBODY, pad: true };
    }
    case 'tells':
    case 'leaves': {
      return {
        ...EVERYBODY,
        lead: true,
        more: crowd > 0.66,
        pad: crowd > 0.6 && rolls.happens('pad', 0.75),
        second: crowd > 0.75 && rolls.happens('second', 0.6),
        answer: rolls.happens('answer', 0.2 + 0.6 * crowd),
      };
    }
    default: {
      throw new TypeError(`Not a stretch: ${String(tells satisfies never)}`);
    }
  }
}

/** The bars of a stretch, over the chords of the tune that is told in it. */
function barsOf(
  { fromBar, bars, tells, semitonesUp }: Section,
  { tells: told, leaves }: Theme,
  scale: Scale,
): Bars {
  const chords = (tells === 'leaves' ? leaves : told).chords;
  // What is short of the whole of a tune is its end.
  const from = tells === 'opens' ? 0 : Math.max(0, chords.length - bars);
  const roots = Array.from(
    { length: bars },
    (_, n) => chords[(from + n) % chords.length] ?? 0,
  );
  if (tells === 'closes') roots.splice(-1, 1, 0);
  return {
    scale: { ...scale, tonic: scale.tonic + semitonesUp },
    roots,
    fromBar,
  };
}

/** `bars` from their `from`th to before their `to`th. */
const cut = ({ scale, roots, fromBar }: Bars, from: number, to: number) => ({
  scale,
  roots: roots.slice(from, to),
  fromBar: fromBar + from,
});

const inOrder = <Played extends { soundsAt: number }>(
  all: Played[],
): Played[] => all.toSorted((one, other) => one.soundsAt - other.soundsAt);

/** Writes `song` out: its tunes, and what each of its players and its drummer does under them. */
export function written(song: Song): Written {
  const { groove, harmony, players, sections, colour, touch } = song;
  const { tonic, mode, busyness } = song;
  const rolls = rollsOf(song.number).under('score');
  const { drums, more, fill, basses, comps, swing }: Groove = GROOVES[groove];
  const { pedal = false }: Harmony = HARMONIES[harmony];
  const metre = metreOf(song);
  const steps = stepsOf(metre);
  const scale = { tonic, mode: MODES[mode] };
  const theme = finished(
    bestTheme(
      { scale, metre },
      { busyness, rootsBy: rootsBy(song, scale) },
      rolls.under('theme'),
    ),
  );
  const pen = penOf(song, steps, swing.of, rolls.under('hands'));
  const figures = rolls.shuffled('basses', basses);
  const combs = rolls.shuffled('comps', comps);
  // The second tune is somebody else's to sing, more often than not.
  const leaver = rolls.happens('leaves to another', 0.6) ? 'second' : 'lead';

  for (const [n, section] of sections.entries()) {
    const own = rolls.under(`section/${String(n)}`);
    const { tells, crowd, bars, fromBar } = section;
    const here = barsOf(section, theme, scale);
    const first = playingIn(section, own);
    const isLeaving = tells === 'leaves';
    const isLast = n === sections.length - 1;
    // The last bar of a song is one chord, let ring.
    const played = isLast ? bars - 1 : bars;
    const half = tells === 'opens' ? Math.floor(bars / 2) : played;
    const figure = (isLeaving ? figures[1] : figures[0]) ?? figures[0] ?? '';
    const comb = (isLeaving ? combs[1] : combs[0]) ?? combs[0] ?? '';
    const vigour = 0.8 + 0.25 * crowd;
    for (const [from, to, playing] of [
      [0, half, first],
      [half, played, { ...EVERYBODY, ...first }],
    ] as const) {
      const now = cut(here, from, to);
      if (playing.bass === true) {
        bassed(pen, now, players.bass, { figure, pedal });
      }
      if (playing.comp === true) {
        comped(pen, now, players.comp, { figure: comb, touch, colour, vigour });
      }
      if (playing.pad === true) {
        padded(pen, now, players.pad, { colour, vigour });
      }
      if (playing.answer === true) {
        answered(pen, now, players.answer, own);
      }
      for (let bar = from; bar < to; bar += 1) {
        const ends = bar === bars - 1 && !isLast;
        if (playing.drums !== true) continue;
        const rhythm = playing.more === true ? { ...drums, ...more } : drums;
        drummed(pen, {
          nthBar: fromBar + bar,
          rhythm,
          fill: ends ? fill : null,
        });
      }
    }
    if (first.lead === true) {
      const told = isLeaving ? theme.leaves : theme.tells;
      const shift = (told.chords.length - bars) * steps;
      const line = told.line
        .filter(({ onset }) => onset >= shift)
        .map((tone) => ({ ...tone, onset: tone.onset - shift }));
      const isAgain = sections.slice(0, n).some((one) => one.tells === tells);
      const said = isAgain ? graced(line, scale, own.under('graced')) : line;
      const by = isLeaving ? players[leaver] : players.lead;
      const sings = { part: 'lead', by, vigour } as const;
      sung(pen, here, said, sings);
      if (first.second === true) {
        const beside = seconded(line, scale, here.roots, steps);
        const other = isLeaving && leaver === 'second' ? 'lead' : 'second';
        sung(pen, here, beside, {
          ...sings,
          part: 'second',
          by: players[other],
        });
      }
    }
    if (n > 0 && crowd > 0.8 && !isLast) {
      pen.strikes('crash', fromBar * steps, 0.8);
    }
    if (isLast) {
      const end = cut(here, played, bars);
      const last = { figure: 'X', touch: 'strummed', colour, vigour } as const;
      bassed(pen, end, players.bass, { figure: 'R.......', pedal: true });
      comped(pen, end, players.comp, last);
      padded(pen, end, players.pad, { colour, vigour });
      pen.strikes('kick', end.fromBar * steps, 1);
      pen.strikes('crash', end.fromBar * steps, 0.7);
    }
  }
  return { tones: inOrder(pen.tones), blows: inOrder(pen.blows) };
}
