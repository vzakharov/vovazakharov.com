import type { Design, KindId } from '../../../design';
import {
  DONE_TO_ANY,
  doneTo,
  type Entry,
  PIECES,
  RIPENED,
  type Theme,
  type Turned,
} from '../../lexicon';
import {
  type Act,
  actsOf,
  type Piece,
  piecesOf,
  type Turn,
  turnsOf,
} from '../../reading';
import { ALIVE } from '../config/calls';
import { fitOf, type Part } from './parts';

/** An entry in a part; one made of another, as a LIT LAMP is, keeps what it was made of. */
type Choice = {
  noun: Entry;
  root: Entry;
  fit: number;
  turned: Turned | null;
};

/** The world a design's kinds are cast from. */
export type Themed = { theme: Theme };

/** The parts given out so far in one theme, and what has been thought of it. */
export type Casting = Themed & {
  picks: ReadonlyMap<KindId, Choice>;
  worth: number;
};

/** What of a design the search asks after at every step, found once. */
export type Plot = {
  parts: readonly Part[];
  acts: readonly Act[];
  turns: readonly Turn[];
  splits: readonly Piece[];
};

/** How many castings are kept from step to step. */
const WIDTH = 6;

/** How many of a theme's nouns are tried in a part, and how many from anywhere. */
const TRIED = 6;
const STRANGERS = 3;

/** What it is worth for the theme to have heard of one's doing that to the other, and of the change. */
const HEARD = 3.5;
const NATURAL = 3;

const fitting = (
  part: Part,
  entries: ReadonlyMap<Entry, number>,
  tried: number,
): Choice[] =>
  [...entries]
    .map(([entry, luck]) => ({
      noun: entry,
      root: entry,
      fit: fitOf(part, entry) + luck,
      turned: null,
    }))
    .toSorted((one, other) => other.fit - one.fit)
    .slice(0, tried);

/** What can become of `was`: what its theme knows of, and failing that what can become of anything. */
function turnedFrom(
  { turnings }: Theme,
  { root, turned }: Choice,
  { isRipening }: Turn,
  isNuisance: boolean,
): readonly Choice[] {
  const { one, traits, figure } = root;
  const isNew = ({ does }: Turned): boolean => does !== turned?.does;
  const known = [...turnings, ...(isRipening ? RIPENED : [])]
    .filter((change) => change.was === one && isNew(change))
    .map(({ now, does, undoes }) => ({
      noun: { ...now, traits },
      root,
      fit: isRipening && !traits.has('ripens') ? 0 : NATURAL,
      turned: { does, undoes },
    }));
  if (known.length > 0 && !isNuisance) return known;
  const kind = ALIVE.has(figure) ? 'somebody' : 'something';
  return DONE_TO_ANY[isNuisance ? 'nuisance' : kind]
    .map(([does, undoes]) => ({ does, undoes }))
    .filter((change) => isNew(change))
    .map((change) => ({
      noun: doneTo(root, change.does),
      root,
      fit: 0,
      turned: change,
    }));
}

const piecesFrom = ({ root }: Choice): readonly Choice[] =>
  PIECES.map((piece) => ({
    noun: {
      ...root,
      one: `${piece} ${root.one}`,
      many: `${piece} ${root.many}`,
    },
    root,
    fit: NATURAL,
    turned: null,
  }));

type Cast = (kind: KindId) => Choice | undefined;

/** Whether the theme has heard of such a thing happening between those cast for it. */
function isHeardOf({ turnings, feuds }: Theme, act: Act, cast: Cast): boolean {
  const who = cast(act.who)?.root.one;
  const whom = cast(act.whom);
  if (who === undefined || whom === undefined) return false;
  if (act.into === null) {
    return feuds.some(
      (feud) => feud.who === who && feud.whom.includes(whom.root.one),
    );
  }
  const into = cast(act.into);
  return turnings.some(({ was, does, by, against }) => {
    if (was !== whom.root.one) return false;
    return into?.turned?.does === does
      ? by.includes(who)
      : whom.turned?.does === does && against.includes(who);
  });
}

/** What two nouns lose by being too alike to tell apart in a picture or a sentence. */
function likeness(one: Choice, other: Choice): number {
  if (one.root === other.root) return 0;
  const words = new Set(other.noun.one.split(' '));
  const shares = one.noun.one.split(' ').some((word) => words.has(word));
  return (one.noun.figure === other.noun.figure ? 1.5 : 0) + (shares ? 3 : 0);
}

/** Who might play `part`, those already cast for `picks` being who they are. */
function choicesFor(
  { theme, picks }: Casting,
  { turns, splits }: Plot,
  { of, isNuisance }: Part,
  usual: readonly Choice[],
): readonly Choice[] {
  const turn = turns.find(({ into }) => into === of);
  const was = turn === undefined ? undefined : picks.get(turn.from);
  if (turn !== undefined && was !== undefined) {
    return turnedFrom(theme, was, turn, isNuisance);
  }
  const piece = splits.find(({ into }) => into === of);
  const whole = piece === undefined ? undefined : picks.get(piece.from);
  return whole === undefined ? usual : piecesFrom(whole);
}

/** Gives out the parts of `plot` among a theme's nouns, in the best way it finds. */
export function castIn(
  theme: Theme,
  plot: Plot,
  own: ReadonlyMap<Entry, number>,
  strangers: ReadonlyMap<Entry, number>,
): Casting | undefined {
  let castings: readonly Casting[] = [{ theme, picks: new Map(), worth: 0 }];
  for (const part of plot.parts) {
    const { of } = part;
    const usual = [
      ...fitting(part, own, TRIED),
      ...fitting(part, strangers, STRANGERS),
    ];
    const concerned = plot.acts.filter(({ who, whom, into }) =>
      [who, whom, into].includes(of),
    );
    const next = castings.flatMap((casting) => {
      const cast = [...casting.picks.values()];
      return choicesFor(casting, plot, part, usual)
        .filter(({ noun }) => cast.every((one) => one.noun.one !== noun.one))
        .map((choice) => {
          let worth = casting.worth + choice.fit;
          for (const one of cast) worth -= likeness(choice, one);
          for (const act of concerned) {
            const isHeard = isHeardOf(theme, act, (one) =>
              one === of ? choice : casting.picks.get(one),
            );
            if (isHeard) worth += HEARD;
          }
          return { casting, choice, worth };
        });
    });
    castings = next
      .toSorted((one, other) => other.worth - one.worth)
      .slice(0, WIDTH)
      .map(({ casting: { picks }, choice, worth }) => ({
        theme,
        picks: new Map([...picks, [of, choice]]),
        worth,
      }));
  }
  return castings[0];
}

/** What the search asks of a design, whatever is made of another coming after it. */
export function plotOf(design: Design, parts: readonly Part[]): Plot {
  const turns = turnsOf(design);
  const splits = piecesOf(design);
  const made = [...turns, ...splits];
  const depthOf = (kind: KindId, seen: readonly KindId[]): number => {
    const from = made.find(({ into }) => into === kind)?.from;
    if (from === undefined || seen.includes(from)) return 0;
    return 1 + depthOf(from, [...seen, from]);
  };
  const isMade = (kind: KindId): number =>
    Number(made.some(({ from, into }) => from === kind || into === kind));
  return {
    acts: actsOf(design).filter(({ isCost }) => !isCost),
    turns,
    splits,
    parts: parts.toSorted(
      ({ of: one }, { of: other }) =>
        isMade(other) - isMade(one) ||
        depthOf(one, [one]) - depthOf(other, [other]) ||
        one - other,
    ),
  };
}
