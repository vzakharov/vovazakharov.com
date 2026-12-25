import type { Body, Design, KindId, Reaction, Rule, Tile } from '../../design';
import { MOST_CELLS, MOST_KINDS } from './world';

/** What a game tells of what happens in it, for whoever draws, sounds or judges it. */
export const HAPPENINGS = [
  'end',
  'turn',
  'bring',
  'score',
  'tally',
  'fill',
  'fling',
  'bounce',
  'warp',
  'take',
  'drop',
  'scare',
  'flip',
  'stun',
  'dig',
  'shove',
  'jump',
  /** The button did its deed. */
  'deed',
  /** The player lost a life. */
  'die',
  'close',
  /** The player went into a game within the game. */
  'enter',
] as const;
export type Happening = (typeof HAPPENINGS)[number];

/** Hears of `what` having happened to one of `kind` at a place. */
export type Tell = (
  what: Happening,
  kind: KindId,
  x: number,
  y: number,
) => void;

export const TELL_NOBODY: Tell = (): void => undefined;

/** A design made ready to be run: what a tick looks up, by kind. */
export type Game = {
  design: Design;
  wide: number;
  tall: number;
  cells: number;
  /** Each kind as a body, null where it is a tile; and the other way round. */
  bodies: ReadonlyArray<Body | null>;
  tiles: ReadonlyArray<Tile | null>;
  /** The rules of `a` meeting `b`, at `a * MOST_KINDS + b`, the choosy ones first. */
  meets: ReadonlyArray<readonly Rule[] | null>;
  /** Whether a tile of the kind is ever solid. */
  solid: Uint8Array;
  /** The tile kinds that do something by themselves. */
  restless: readonly KindId[];
  reactions: readonly Reaction[];
  /** The kinds another of which comes in when one goes. */
  renewed: readonly KindId[];
  /** The kinds that send something out. */
  emitting: readonly KindId[];
};

const isRestless = (tile: Tile): boolean =>
  tile.falls || tile.spreads !== undefined || tile.fades !== undefined;

/** `design` made ready to run; throws where it is more than a world holds. */
export function gameOf(design: Design): Game {
  const { kinds, rules, board, reactions } = design;
  const { wide, tall } = board;
  if (kinds.length > MOST_KINDS || wide * tall > MOST_CELLS) {
    throw new Error('A design too big for the world');
  }
  const meets: Array<Rule[] | null> = Array.from(
    { length: MOST_KINDS * MOST_KINDS },
    () => null,
  );
  for (const rule of [...rules].toSorted(
    (one, other) => Number(one.terms === 'any') - Number(other.terms === 'any'),
  )) {
    const at = rule.a * MOST_KINDS + rule.b;
    meets[at] = [...(meets[at] ?? []), rule];
  }
  const kindsWhere = (holds: (kind: (typeof kinds)[number]) => boolean) =>
    kinds.flatMap((kind, id) => (holds(kind) ? [id] : []));
  return {
    design,
    wide,
    tall,
    cells: wide * tall,
    bodies: kinds.map((kind) => (kind.form === 'body' ? kind : null)),
    tiles: kinds.map((kind) => (kind.form === 'tile' ? kind : null)),
    meets,
    solid: Uint8Array.from(kinds, (kind) =>
      Number(kind.form === 'tile' && kind.solid),
    ),
    restless: kindsWhere((kind) => kind.form === 'tile' && isRestless(kind)),
    reactions,
    renewed: kindsWhere(({ stock }) => stock.again > 0),
    emitting: kindsWhere(({ emits }) => emits !== undefined),
  };
}
