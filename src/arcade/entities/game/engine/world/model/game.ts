import type { Span } from '@/arcade/shared/glass';

import {
  type Body,
  type Design,
  formsOf,
  type KindId,
  type Rule,
  type Shape,
  type Tile,
  type WithDesign,
} from '../../../design';
import { type Flank, flanksOf, type Levels, levelsOf } from './levels';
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
  /** They came back out of it, as a play tells and no board does. */
  'leave',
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
export type Game = WithDesign &
  Span & {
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
    /** The kinds another of which comes in when one goes. */
    renewed: readonly KindId[];
    /** The kinds that send something out. */
    emitting: readonly KindId[];
    /** What happens in a full row, and by kind, whether a tile helps to fill one. */
    rowed: readonly Rule[];
    fills: Uint8Array;
    /** Each shape the player falls as, in its four turns. */
    forms: ReadonlyArray<readonly Shape[]>;
    /** How far each of those goes from the corner of its box, across and down. */
    boxes: ReadonlyArray<ReadonlyArray<readonly [number, number]>>;
    /**
     * What is of one height, and what is one above another, at each quarter
     * turn of the pull; none where nothing asks.
     */
    levels: readonly Levels[];
    flanks: ReadonlyArray<readonly Flank[]>;
  };

/** By kind, whether a tile fills a row: what is laid in one, what goes with it, and what that becomes. */
function fillingOf(rowed: readonly Rule[]): Uint8Array {
  const fills = new Uint8Array(MOST_KINDS);
  for (const { a, b, does } of rowed) {
    for (const kind of [a, b]) fills[kind] = 1;
    for (const effect of does) if (effect.do === 'turn') fills[effect.into] = 1;
  }
  return fills;
}

const boxOf = (shape: Shape): readonly [number, number] => [
  Math.max(...shape.map(([x]) => x)) + 1,
  Math.max(...shape.map(([, y]) => y)) + 1,
];

const isRestless = (tile: Tile): boolean =>
  tile.falls || tile.spreads !== undefined || tile.fades !== undefined;

/** `design` made ready to run; throws where it is more than a world holds. */
export function gameOf(design: Design): Game {
  const { kinds, rules, board, laws, falling } = design;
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
  const forms = (falling?.shapes ?? []).map((shape) => formsOf(shape));
  const rowed = rules.filter(({ terms }) => terms === 'row');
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
    renewed: kindsWhere(({ stock }) => stock.again > 0),
    emitting: kindsWhere(({ emits }) => emits !== undefined),
    rowed,
    fills: fillingOf(rowed),
    forms,
    boxes: forms.map((turns) => turns.map((shape) => boxOf(shape))),
    levels:
      falling === undefined && rowed.length === 0
        ? []
        : levelsOf(board, laws.pull),
    flanks: falling === undefined ? [] : flanksOf(board, laws.pull),
  };
}

export type WithGame = { game: Game };
