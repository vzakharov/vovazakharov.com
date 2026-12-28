import {
  type Design,
  type Effect,
  type KindId,
  NOTHING,
  type Rule,
  type Which,
  type WithTerms,
  type WithWhy,
  YOU,
} from '../../../design';

/** One thing's doing another in, or making something else of it. */
export type Doing = WithTerms & {
  who: KindId;
  whom: KindId;
  /** What becomes of it; null where that is its end. */
  into: KindId | null;
};

export type Act = Doing &
  WithWhy & {
    /** Whether it is only what doing the real work costs: the shot that is gone when it has hit. */
    isCost: boolean;
    isCounted: boolean;
    /** Whether it costs the player a life, wherever they are. */
    isFatal: boolean;
  };

const otherOf = (which: Which): Which => (which === 'a' ? 'b' : 'a');

const has = (rule: Rule, what: Effect['do']): boolean =>
  rule.does.some((effect) => effect.do === what);

/** Who is done to what by whom, rule by rule and then tile by tile. */
export function actsOf(design: Design): readonly Act[] {
  const { kinds, rules, reactions } = design;
  const isMeans = (kind: KindId): boolean =>
    ['shot', 'tool'].includes(kinds[kind]?.role ?? '');
  return [
    ...rules.flatMap((rule) => {
      const { a, b, does, terms, why } = rule;
      const done = does.flatMap((effect) => {
        if (effect.do !== 'end' && effect.do !== 'turn') return [];
        const into = effect.do === 'turn' ? effect.into : null;
        return [{ who: rule[otherOf(effect.to)], whom: rule[effect.to], into }];
      });
      const isAllMeans = done.every(({ whom }) => isMeans(whom));
      const isCrash = a === b;
      return done.map((act, nth) => ({
        ...act,
        terms,
        why,
        isCost: isCrash
          ? act.into === null && done.length > 1
          : isMeans(act.whom) && (!isAllMeans || nth > 0),
        isCounted: has(rule, 'tally'),
        isFatal: has(rule, 'cost'),
      }));
    }),
    ...reactions.flatMap(({ a, b, into: [toA, toB], why }) =>
      [
        { who: b, whom: a, to: toA },
        { who: a, whom: b, to: toB },
      ]
        .filter(({ whom, to }) => whom !== to)
        .map(({ who, whom, to }) => ({
          who,
          whom,
          // What becomes the very thing that did it is eaten up by it.
          into: to === who || to === NOTHING ? null : to,
          terms: 'any' as const,
          why,
          isCost: false,
          isCounted: false,
          isFatal: false,
        })),
    ),
  ];
}

export const effectOf = <Do extends Effect['do']>(
  { does }: Rule,
  what: Do,
): Extract<Effect, { do: Do }> | undefined =>
  does.find(
    (effect): effect is Extract<Effect, { do: Do }> => effect.do === what,
  );

/** Who keeps the other side of the board, where somebody does. */
export function rivalOf({ kinds }: Design): KindId | undefined {
  const rival = kinds.findIndex(
    (kind) => kind.form === 'body' && kind.drive.do === 'rally',
  );
  return rival === -1 ? undefined : rival;
}

/** Whether a rule is the end of the player. */
export const isDeath = (rule: Rule): boolean =>
  rule.does.some((effect) => effect.do === 'end' && rule[effect.to] === YOU);

/** A thing's coming apart into others. */
export type Piece = { from: KindId; into: KindId };

/** A thing's becoming another: by somebody's hand, by itself, or by what lies beside it. */
export type Turn = Piece & {
  /** Whether it takes nothing but time. */
  isRipening: boolean;
};

/**
 * Every turning there is, each once, and one that is another's undoing left
 * out: what stands at the beginning is what is turned.
 */
export function turnsOf(design: Design): readonly Turn[] {
  const { kinds } = design;
  const all: Turn[] = [
    ...actsOf(design).flatMap(({ whom, into, isCost }) =>
      into === null || isCost ? [] : [{ from: whom, into, isRipening: false }],
    ),
    ...kinds.flatMap((kind, from) => {
      if (kind.form === 'body' || kind.fades === undefined) return [];
      const { into } = kind.fades;
      return [{ from, into, isRipening: true }];
    }),
  ].filter(
    ({ from, into }) =>
      from !== YOU && into !== YOU && into !== NOTHING && from !== into,
  );
  const stands = (kind: KindId): number =>
    Number((kinds[kind]?.stock.count ?? 0) > 0);
  const turns: Turn[] = [];
  for (const turn of all.toSorted(
    (one, other) => stands(other.from) - stands(one.from),
  )) {
    const { from, into } = turn;
    const isTold = turns.some(
      (told) =>
        (told.from === from && told.into === into) ||
        (told.from === into && told.into === from),
    );
    if (!isTold) turns.push(turn);
  }
  return turns;
}

/** Which kinds come out of which in pieces: what a rule ends and brings in its place. */
export const piecesOf = ({ rules }: Design): readonly Piece[] =>
  rules.flatMap((rule) => {
    const brought = effectOf(rule, 'bring');
    if (brought?.at !== 'here') return [];
    const ended = rule.does.flatMap((effect) =>
      effect.do === 'end' ? [rule[effect.to]] : [],
    );
    const from = ended.findLast(
      (kind) => kind !== YOU && kind !== brought.kind,
    );
    return from === undefined ? [] : [{ from, into: brought.kind }];
  });
