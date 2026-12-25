import {
  type Design,
  type Effect,
  type KindId,
  NOTHING,
  type Rule,
  type Which,
  YOU,
} from '../../../design';

/** One thing's doing another in, or making something else of it. */
export type Act = {
  who: KindId;
  whom: KindId;
  /** What becomes of it; null where that is its end. */
  into: KindId | null;
  rule: Rule;
  /** Whether it is only what doing the rule's real work costs: the shot that is gone when it has hit. */
  isCost: boolean;
};

const otherOf = (which: Which): Which => (which === 'a' ? 'b' : 'a');

type IsMeansParams = { whom: KindId };

/** Who is done to what by whom, rule by rule. */
export const actsOf = ({ kinds, rules }: Design): readonly Act[] =>
  rules.flatMap((rule) => {
    const acts = rule.does.flatMap((effect) => {
      if (effect.do !== 'end' && effect.do !== 'turn') return [];
      return [
        {
          who: rule[otherOf(effect.to)],
          whom: rule[effect.to],
          into: effect.do === 'turn' ? effect.into : null,
          rule,
        },
      ];
    });
    const isMeans = acts.map(({ whom }) =>
      ['shot', 'tool'].includes(kinds[whom]?.role ?? ''),
    );
    const isAllMeans = isMeans.every(Boolean);
    return acts.map((act, nth) => ({
      ...act,
      isCost: isMeans[nth] === true && (!isAllMeans || nth > 0),
    }));
  });

/** The first effect of a kind that a rule has, if it has one. */
export const effectOf = <Do extends Effect['do']>(
  { does }: Rule,
  what: Do,
): Extract<Effect, { do: Do }> | undefined =>
  does.find(
    (effect): effect is Extract<Effect, { do: Do }> => effect.do === what,
  );

/** Whether a rule is the end of the player. */
export const isDeath = (rule: Rule): boolean =>
  rule.does.some((effect) => effect.do === 'end' && rule[effect.to] === YOU);

/** A thing's becoming another: by somebody's hand, by itself, or by what lies beside it. */
export type Turn = {
  from: KindId;
  into: KindId;
  /** Whether it takes nothing but time. */
  isRipening: boolean;
};

/**
 * Every turning there is, each once, and one that is another's undoing left
 * out: what stands at the beginning is what is turned.
 */
export function turnsOf(design: Design): readonly Turn[] {
  const { kinds, reactions } = design;
  const isRipening = false;
  const all: Turn[] = [
    ...actsOf(design).flatMap(({ whom, into, isCost }) =>
      into === null || isCost ? [] : [{ from: whom, into, isRipening }],
    ),
    ...reactions.flatMap(({ a, b, into }) => [
      { from: a, into: into[0], isRipening },
      { from: b, into: into[1], isRipening },
    ]),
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

/** A thing's coming apart into others. */
export type Piece = { from: KindId; into: KindId };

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
