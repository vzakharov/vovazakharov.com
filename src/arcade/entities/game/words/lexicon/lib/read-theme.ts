import { FIGURES, type Noun, pluralOf } from '../../speech';
import { doneOf } from '../../verbs';
import { RIPENINGS, STRANGERS_TOLD } from '../config/common';
import { HALLS } from '../config/halls';
import { NIGHTS } from '../config/nights';
import { STREETS } from '../config/streets';
import { TRADES } from '../config/trades';
import { WILDS } from '../config/wilds';
import { type Placed, type Told, type Trait, TRAITS } from '../model/theme';

export type Entry = Noun & { traits: ReadonlySet<Trait> };

/** The verb for what one does to another. */
type WithVerb = { does: string };

/** The verbs for a thing's becoming another, there and back. */
export type Turned = WithVerb & { undoes: string };

/** What `was` can become, at whose hands, and who would have it back. */
export type Change = Turned & {
  was: string;
  now: Noun;
  by: readonly string[];
  against: readonly string[];
};

/** Who does what to whom, and that is the end of whom. */
type Feud = WithVerb & { doer: string; whom: readonly string[] };

/** A small world: where it is, what runs low there, who is in it, and what they do to each other. */
export type Theme = Placed & {
  nouns: readonly Entry[];
  turnings: readonly Change[];
  feuds: readonly Feud[];
};

const partsOf = (line: string, form: RegExp): string[] => {
  const read = form.exec(line);
  if (read === null) throw new Error(`Not in the lexicon's language: ${line}`);
  return [...read].map((part: string | undefined) => part ?? '');
};

const listOf = (names: string): readonly string[] =>
  names === '' ? [] : names.split(', ');

function entryOf(line: string): Entry {
  const [, one = '', many = '', rest = ''] = partsOf(
    line,
    /^([ 'A-Z-]+?)(?:\/([ 'A-Z-]+))? ([ a-z]+)$/,
  );
  const [drawn, ...named] = rest.split(' ');
  const figure = FIGURES.find((known) => known === drawn);
  const traits = TRAITS.filter((trait) => named.includes(trait));
  if (figure === undefined || traits.length !== named.length) {
    throw new Error(`No such figure or trait: ${line}`);
  }
  const mass = traits.includes('mass');
  const plural = many === '' ? pluralOf(one) : many;
  return {
    one,
    many: mass ? one : plural,
    figure,
    mass,
    pronoun: traits.includes('she')
      ? 'SHE'
      : traits.includes('he')
        ? 'HE'
        : 'IT',
    traits: new Set(traits),
  };
}

/** `noun` once `verb` has been done to it: LIT LAMP. */
export const doneTo = <N extends Noun>(noun: N, verb: string): N => ({
  ...noun,
  one: `${doneOf(verb)} ${noun.one}`,
  many: `${doneOf(verb)} ${noun.many}`,
});

function changeOf(line: string, nouns: readonly Entry[]): Change {
  const [, was = '', now = '', does = '', by = '', undoes = '', against = ''] =
    partsOf(
      line,
      /^([^:]+?)(?: to ([^:]+))?: ([^;]+?)(?: by ([^;]+))?; ([^;]+?)(?: by ([^;]+))?$/,
    );
  const noun = nouns.find(({ one }) => one === was);
  if (noun === undefined) throw new Error(`Nobody to change: ${line}`);
  return {
    was,
    now:
      now === ''
        ? doneTo(noun, does)
        : { ...noun, one: now, many: pluralOf(now) },
    does,
    by: listOf(by),
    undoes,
    against: listOf(against),
  };
}

function feudOf(line: string): Feud {
  const [, who = '', does = '', whom = ''] = partsOf(
    line,
    /^([^:]+): ([^:]+): ([^:]+)$/,
  );
  return { doer: who, does, whom: listOf(whom) };
}

const themeOf = ({ nouns, changes, feuds, ...placed }: Told): Theme => {
  const entries = nouns.map((line) => entryOf(line));
  return {
    ...placed,
    nouns: entries,
    turnings: changes.map((line) => changeOf(line, entries)),
    feuds: feuds.map((line) => feudOf(line)),
  };
};

export const THEMES: readonly Theme[] = [
  ...TRADES,
  ...HALLS,
  ...WILDS,
  ...NIGHTS,
  ...STREETS,
].map((told) => themeOf(told));

/** Who and what turns up in any theme. */
export const ANYWHERE: readonly Entry[] = STRANGERS_TOLD.map((line) =>
  entryOf(line),
);

/** What becomes of some of them in time. */
export const RIPENED: readonly Change[] = RIPENINGS.map((line) =>
  changeOf(line, ANYWHERE),
);
