import type { Design, KindId } from '../../../design';
import { DEEDS, doneTo, type Entry, PIECES, type Theme } from '../../lexicon';
import { type Act, actsOf, piecesOf, type Turn, turnsOf } from '../../reading';
import { ALIVE } from '../config/calls';
import { fitOf, type Part } from './parts';

/** A thing's becoming another, with the verbs for it there and back. */
export type Turned = Turn & { does: string; undoes: string };

/** An entry in a part; one made of another, as a LIT LAMP is, keeps what it was made of. */
type Pick = { entry: Entry; root: Entry; fit: number; turned: Turned | null };

/** The parts given out so far in one theme, and what has been thought of it. */
export type Casting = {
  theme: Theme;
  picks: ReadonlyMap<KindId, Pick>;
  worth: number;
};

/** What of a design the search asks after at every step, found once. */
export type Plot = {
  parts: readonly Part[];
  acts: readonly Act[];
  turns: readonly Turn[];
  pieces: readonly Turn[];
};

/** How many castings are kept from step to step. */
const WIDTH = 8;

/** How many of a theme's nouns are tried in a part, and how many from anywhere. */
const TRIED = 7;

const QUARREL = 3.5;
const TURN = 3;

/** What a noun from outside the theme loses by it. */
export const STRANGER = 1.5;

const fitting = (
  part: Part,
  entries: ReadonlyMap<Entry, number>,
  most: number,
): Pick[] =>
  [...entries]
    .map(([entry, luck]) => ({
      entry,
      root: entry,
      fit: fitOf(part, entry) + luck,
      turned: null,
    }))
    .toSorted((one, other) => other.fit - one.fit)
    .slice(0, most);

/** What `from` can be turned into in this theme, and failing that in any. */
function turnedFrom(
  theme: Theme,
  { root, turned }: Pick,
  turn: Turn,
): readonly Pick[] {
  const known = theme.changes
    .filter(({ was, does }) => was === root.one && does !== turned?.does)
    .map(({ now, does, undoes }) => ({
      entry: { ...now, traits: root.traits },
      root,
      fit: TURN,
      turned: { ...turn, does, undoes },
    }));
  if (known.length > 0) return known;
  const deeds = DEEDS[ALIVE.has(root.figure) ? 'somebody' : 'something'];
  return deeds
    .filter(([does]) => does !== turned?.does)
    .map(([does, undoes]) => ({
      entry: doneTo(root, does),
      root,
      fit: 0,
      turned: { ...turn, does, undoes },
    }));
}

const pieceOf = ({ root }: Pick): readonly Pick[] =>
  PIECES.map((piece) => ({
    entry: {
      ...root,
      one: `${piece} ${root.one}`,
      many: `${piece} ${root.many}`,
    },
    root,
    fit: 2,
    turned: null,
  }));

/** What an act is worth for the theme's having heard of it, all who are in it being cast. */
function known({ theme, picks }: Casting, act: Act, cast: Cast): number {
  const who = cast(act.who);
  const whom = cast(act.whom);
  if (who === undefined || whom === undefined) return 0;
  const doer = who.root.one;
  if (act.into === null) {
    const isFeud = theme.feuds.some(
      (feud) => feud.who === doer && feud.whom.includes(whom.root.one),
    );
    return isFeud ? QUARREL : 0;
  }
  const into = cast(act.into);
  if (into === undefined) return 0;
  const isOwn = theme.changes.some(({ was, by, against, does }) => {
    if (was !== whom.root.one) return false;
    return into.turned?.does === does
      ? by.includes(doer)
      : whom.turned?.does === does && against.includes(doer);
  });
  return isOwn && picks.size > 0 ? QUARREL : 0;
}

type Cast = (kind: KindId) => Pick | undefined;

/** What two nouns lose by being too alike to tell apart in a picture or a sentence. */
function likeness(one: Pick, other: Pick): number {
  if (one.root === other.root) return 0;
  const words = other.entry.one.split(' ');
  const shares = one.entry.one.split(' ').some((word) => words.includes(word));
  return (one.entry.figure === other.entry.figure ? 1.5 : 0) + (shares ? 3 : 0);
}

/** Gives out the parts of `plot` among a theme's nouns, the best few ways there are. */
export function castIn(
  theme: Theme,
  { parts, acts, turns, pieces }: Plot,
  own: ReadonlyMap<Entry, number>,
  strangers: ReadonlyMap<Entry, number>,
): Casting | undefined {
  let castings: readonly Casting[] = [{ theme, picks: new Map(), worth: 0 }];
  for (const part of parts) {
    const { kind } = part;
    const usual = [
      ...fitting(part, own, TRIED),
      ...fitting(part, strangers, 2),
    ];
    const concerned = acts.filter(
      ({ who, whom, into }) => who === kind || whom === kind || into === kind,
    );
    const turn = turns.find(({ into }) => into === kind);
    const piece = pieces.find(({ into, from }) => into === kind && from !== kind);
    const next: Array<{ from: Casting; pick: Pick; worth: number }> = [];
    for (const casting of castings) {
      const { picks, worth } = casting;
      const was = turn === undefined ? undefined : picks.get(turn.from);
      const whole = piece === undefined ? undefined : picks.get(piece.from);
      const tried =
        was !== undefined && turn !== undefined
          ? turnedFrom(theme, was, turn)
          : [...(whole === undefined ? [] : pieceOf(whole)), ...usual];
      for (const pick of tried) {
        const names = [...picks.values()];
        if (names.some(({ entry }) => entry.one === pick.entry.one)) continue;
        const cast: Cast = (one) => (one === kind ? pick : picks.get(one));
        let gain = pick.fit;
        for (const act of concerned) gain += known(casting, act, cast);
        for (const name of names) gain -= likeness(pick, name);
        next.push({ from: casting, pick, worth: worth + gain });
      }
    }
    castings = next
      .toSorted((one, other) => other.worth - one.worth)
      .slice(0, WIDTH)
      .map(({ from, pick, worth }) => ({
        theme,
        picks: new Map([...from.picks, [kind, pick]]),
        worth,
      }));
  }
  return castings[0];
}

/** The search's questions of a design, the parts in the order they are given out: what turns before what it turns into. */
export function plotOf(design: Design, parts: readonly Part[]): Plot {
  const acts = actsOf(design);
  const turns = turnsOf(design);
  const pieces = piecesOf(design);
  const made = [...turns, ...pieces].filter(({ from, into }) => from !== into);
  const depth = (kind: KindId, seen: readonly KindId[]): number => {
    const from = made.find(({ into }) => into === kind)?.from;
    if (from === undefined || seen.includes(from)) return 0;
    return 1 + depth(from, [...seen, from]);
  };
  const isTurned = (kind: KindId): number =>
    Number(made.some(({ from, into }) => from === kind || into === kind));
  return {
    acts,
    turns,
    pieces,
    parts: parts.toSorted(
      (one, other) =>
        isTurned(other.kind) - isTurned(one.kind) ||
        depth(one.kind, [one.kind]) - depth(other.kind, [other.kind]) ||
        one.kind - other.kind,
    ),
  };
}
