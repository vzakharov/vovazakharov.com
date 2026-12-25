import type { Rolls } from '@/arcade/shared/rolls';

import { type Design, type KindId, YOU } from '../../../design';
import {
  ANYWHERE,
  type Entry,
  type Theme,
  THEMES,
  type Turned,
} from '../../lexicon';
import { isSole } from '../../reading';
import type { Pronoun, Subject } from '../../speech';
import { fitOf, type Part, partOf } from './parts';
import { castIn, type Casting, plotOf, type Themed } from './search';

/** Who plays what in a design, and what the world they come from knows of them. */
export type Cast = Themed & {
  /** By kind. */
  subjects: readonly Subject[];
  /** The verbs for `from`'s becoming `into`; null where neither is made of the other. */
  turned: (from: KindId, into: KindId) => string | null;
  /** The verb for what `who` does to `whom` in this world, if it is known for it. */
  feud: (who: KindId, whom: KindId) => string | null;
};

/**
 * How many themes are dealt, how many of those looked into, and how many of the
 * best the dice choose among.
 */
const DEALT = 14;
const LOOKED = 10;
const CHOICE = [4, 3, 3, 2, 2] as const;

/** How far luck can put a noun, and a theme, before its betters. */
const LUCK = 2.5;
const THEME_LUCK = 8;

/** What a noun from outside the theme loses by it. */
const STRANGER = 2;

const lucky = (
  entries: readonly Entry[],
  rolls: Rolls,
  less: number,
): ReadonlyMap<Entry, number> =>
  new Map(
    entries.map((entry) => [entry, LUCK * rolls.share(entry.one) - less]),
  );

/** How well the theme's nouns would do if every part could have the best for it. */
const promiseOf = ({ nouns }: Theme, parts: readonly Part[]): number =>
  parts.reduce(
    (sum, part) => sum + Math.max(...nouns.map((entry) => fitOf(part, entry))),
    0,
  );

function chosen(design: Design, rolls: Rolls): Casting {
  const parts = design.kinds.map((shape, kind) => partOf(design, kind, shape));
  const plot = plotOf(design, parts);
  const strangers = lucky(ANYWHERE, rolls.under('anywhere'), STRANGER);
  const themes = rolls
    .shuffled('themes', THEMES)
    .slice(0, DEALT)
    .map((theme) => ({
      theme,
      promise:
        promiseOf(theme, parts) + THEME_LUCK * rolls.share(`theme/${theme.at}`),
    }))
    .toSorted((one, other) => other.promise - one.promise)
    .slice(0, LOOKED);
  const castings = themes
    .flatMap(({ theme }) => {
      const own = lucky(theme.nouns, rolls.under(theme.at), 0);
      const casting = castIn(theme, plot, own, strangers);
      return casting === undefined ? [] : [casting];
    })
    .toSorted((one, other) => other.worth - one.worth);
  return rolls.weighed(
    'casting',
    CHOICE.flatMap((weight, nth) => {
      const casting = castings[nth];
      return casting === undefined ? [] : [[casting, weight] as const];
    }),
  );
}

/** Finds the world whose people do what the things in `design` do, and gives out the parts. */
export function castOf(design: Design, rolls: Rolls): Cast {
  const { theme, picks } = chosen(design, rolls);
  const pick = (kind: KindId) => {
    const choice = picks.get(kind);
    if (choice === undefined) throw new Error(`Nobody plays ${String(kind)}`);
    return choice;
  };
  const people: readonly Pronoun[] = ['SHE', 'HE'];
  const turnedInto = (kind: KindId): Turned | null => pick(kind).turned;
  return {
    theme,
    subjects: design.kinds.map((_, kind) => {
      const { noun } = pick(kind);
      const { one, many, figure, mass, pronoun } = noun;
      const isPerson = figure === 'person' && pronoun === 'IT';
      return {
        one,
        many,
        figure,
        mass,
        pronoun: isPerson
          ? rolls.among(`pronoun/${String(kind)}`, people)
          : pronoun,
        sole: isSole(design, kind),
      };
    }),
    turned: (from, into) => {
      if (from === YOU || into === YOU || pick(from).root !== pick(into).root) {
        return null;
      }
      const forth = turnedInto(into);
      // Of two that are both made of a third, the later one is what the earlier becomes.
      return forth !== null && forth.does !== turnedInto(from)?.does
        ? forth.does
        : (turnedInto(from)?.undoes ?? null);
    },
    feud: (who, whom) =>
      theme.feuds.find(
        (feud) =>
          feud.doer === pick(who).root.one &&
          feud.whom.includes(pick(whom).root.one),
      )?.does ?? null,
  };
}
