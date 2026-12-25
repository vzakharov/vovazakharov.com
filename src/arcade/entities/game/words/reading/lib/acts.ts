import {
  type Design,
  type Effect,
  type KindId,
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
};

const otherOf = (which: Which): Which => (which === 'a' ? 'b' : 'a');

/** Who is done to what by whom, rule by rule. */
export const actsOf = ({ rules }: Design): readonly Act[] =>
  rules.flatMap((rule) =>
    rule.does.flatMap((effect) => {
      if (effect.do !== 'end' && effect.do !== 'turn') return [];
      return [
        {
          who: rule[otherOf(effect.to)],
          whom: rule[effect.to],
          into: effect.do === 'turn' ? effect.into : null,
          rule,
        },
      ];
    }),
  );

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
export type Turn = { from: KindId; into: KindId };

/**
 * Every turning there is, each once, and one that is another's undoing left
 * out: the way that is first in the design is the way forward.
 */
export function turnsOf(design: Design): readonly Turn[] {
  const { kinds, reactions } = design;
  const all: Turn[] = [
    ...actsOf(design).flatMap(({ whom, into }) =>
      into === null ? [] : [{ from: whom, into }],
    ),
    ...kinds.flatMap((kind, from) =>
      kind.form === 'tile' && kind.fades !== undefined
        ? [{ from, into: kind.fades.into }]
        : [],
    ),
    ...reactions.flatMap(({ a, b, into }) => [
      { from: a, into: into[0] },
      { from: b, into: into[1] },
    ]),
  ].filter(({ from, into }) => from !== YOU && into !== YOU && from !== into);
  const stands = (kind: KindId): number =>
    Number((kinds[kind]?.stock.count ?? 0) > 0);
  const forward = all.toSorted(
    (one, other) => stands(other.from) - stands(one.from),
  );
  const turns: Turn[] = [];
  for (const { from, into } of forward) {
    const isTold = turns.some(
      (turn) =>
        (turn.from === from && turn.into === into) ||
        (turn.from === into && turn.into === from),
    );
    if (!isTold) turns.push({ from, into });
  }
  return turns;
}

/** Which kinds come out of which in pieces: what a rule ends and brings in its place. */
export const piecesOf = ({ rules }: Design): readonly Turn[] =>
  rules.flatMap((rule) => {
    const brought = effectOf(rule, 'bring');
    if (brought === undefined || brought.at !== 'here') return [];
    const ended = rule.does.find(
      (effect) =>
        effect.do === 'end' &&
        rule[effect.to] !== YOU &&
        rule[effect.to] !== brought.kind,
    );
    if (ended?.do !== 'end') return [];
    return [{ from: rule[ended.to], into: brought.kind }];
  });
