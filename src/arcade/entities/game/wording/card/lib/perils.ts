import { isPlumb, type KindId, type Loss, NOTHING, YOU } from '../../../design';
import {
  actTold,
  goingTold,
  type Said,
  SAYS,
  type Teller,
  type Told,
  verbOf,
} from '../../line';
import { actsOf, effectOf, isDeath, rivalOf, secondsOf } from '../../reading';
import { LOSES, SHUNS } from '../config/warnings';

/** The most kinds one line can warn of, and the most letters it can do it in. */
const MOST = 4;
const LONGEST = 56;

/** What it is the player's end to touch. */
export const killersOf = ({ design: { rules } }: Teller): readonly KindId[] => [
  ...new Set(
    rules.flatMap((rule) =>
      isDeath(rule) ? [rule.a === YOU ? rule.b : rule.a] : [],
    ),
  ),
];

/** What is said of `kinds`, all of them deadly, by whether the player has other business with them. */
function warningOf(
  teller: Teller,
  kinds: readonly KindId[],
): { patterns: readonly string[]; said?: Said } {
  const { english, rolls } = teller.speaker;
  const isMet = (kind: KindId): boolean =>
    teller.design.rules.some(
      (rule) => rule.a === YOU && rule.b === kind && !isDeath(rule),
    );
  if (kinds.every((kind) => isMet(kind))) return { patterns: SAYS.kills };
  if (kinds.some((kind) => isMet(kind))) return { patterns: SAYS.killsAll };
  const [who = YOU, ...others] = kinds;
  if (others.length > 0 || rolls.happens('shunned', 0.5)) {
    return { patterns: SHUNS[english] };
  }
  const harm = { who, whom: YOU, into: null, terms: 'any' } as const;
  return { patterns: SAYS.harms, said: { do: verbOf(teller, harm) } };
}

/** All that is deadly, as many to a line as go in it. */
function deathsTold(teller: Teller): Told[] {
  const { cast, tell } = teller;
  const lines: KindId[][] = [];
  const lengthOf = (kinds: readonly KindId[]): number =>
    kinds.reduce(
      (sum, kind) => sum + (cast.subjects[kind]?.many.length ?? 0) + 5,
      0,
    );
  for (const kind of killersOf(teller)) {
    const last = lines.at(-1);
    const isFull =
      last === undefined ||
      last.length === MOST ||
      lengthOf([...last, kind]) > LONGEST;
    if (isFull) lines.push([kind]);
    else last.push(kind);
  }
  return lines.map((kinds, nth) => {
    const met = kinds.length > 2 ? [] : (['meets', YOU] as const);
    const figures = [...kinds, ...met, 'gives', 'death'] as const;
    const { patterns, said } = warningOf(teller, kinds);
    return tell(nth === 0 ? 7 : 5.5, figures, patterns, { K: kinds }, said);
  });
}

function lossTold({ design, tell }: Teller, loss: Loss): Told {
  switch (loss.when) {
    case 'fewer': {
      const { of, than } = loss;
      if (than === 1) {
        const figures = ['all', of, 'gone', 'gives', 'death'] as const;
        return tell(6.5, figures, SAYS.losesAll, { K: of });
      }
      const figures = ['many', of, 'gone', 'gives', 'death'] as const;
      return tell(6.5, figures, LOSES.fewer, { K: of }, { n: than });
    }
    case 'more': {
      const { of, than } = loss;
      const figures = ['many', 'many', of, 'gives', 'death'] as const;
      return tell(6.4, figures, LOSES.more, { K: of }, { n: than });
    }
    case 'empty': {
      const isKept = design.aim.want === 'last';
      const figures = ['time', 'gone', 'gives', 'death'] as const;
      return tell(isKept ? 7.1 : 3.5, figures, LOSES.empty);
    }
    case 'late': {
      const figures = ['time', 'gone', 'gives', 'death'] as const;
      const n = secondsOf(loss.ticks);
      return tell(2, figures, LOSES.late, {}, { n });
    }
    case 'beaten': {
      const figures = [loss.by, 'gives', 'round', 'gives', 'death'] as const;
      return tell(8.4, figures, LOSES.beaten, { K: loss.by });
    }
    default: {
      throw new TypeError(
        `Not a loss: ${JSON.stringify(loss satisfies never)}`,
      );
    }
  }
}

function wakeTold(teller: Teller): Told[] {
  const { design, tell } = teller;
  const { laws, rules, falling } = design;
  const lines: Told[] = [];
  if (falling !== undefined) {
    const figures = ['many', falling.of, 'gives', 'death'] as const;
    const isAtTop = isPlumb(laws.pull) && laws.turnsEvery === 0;
    const patterns = isAtTop ? SAYS.heaps : SAYS.blocks;
    lines.push(tell(7, figures, patterns, { K: falling.of }));
  }
  if (laws.trail !== NOTHING && killersOf(teller).includes(laws.trail)) {
    const figures = [YOU, 'gives', laws.trail] as const;
    lines.push(tell(5.6, figures, SAYS.leaves, { K: laws.trail }));
  }
  if (laws.tailLength > 0) {
    const figures = [YOU, 'meets', YOU, 'gives', 'death'] as const;
    lines.push(tell(6.8, figures, SAYS.bitesTail));
  }
  const meal = rules.find((rule) => effectOf(rule, 'grow') !== undefined);
  if (meal !== undefined) {
    const figures = [YOU, 'meets', meal.b, 'gives', 'many', YOU] as const;
    lines.push(tell(5, figures, SAYS.growsTail, { K: meal.b }));
  }
  return lines;
}

function increaseTold({ design: { kinds, aim }, tell }: Teller): Told[] {
  return kinds.flatMap((shape, kind) => {
    const lines: Told[] = [];
    const isKept = aim.want === 'band' && aim.of === kind;
    if (shape.emits?.kind === kind) {
      const figures = [kind, 'gives', 'many', kind] as const;
      lines.push(tell(6.6, figures, SAYS.multiplies, { K: kind }));
    } else if (shape.emits !== undefined) {
      const { kind: sent } = shape.emits;
      const figures = [kind, 'gives', sent] as const;
      lines.push(tell(5, figures, SAYS.throws, { W: kind, K: sent }));
    }
    if (shape.form === 'tile' && shape.spreads !== undefined) {
      const figures = [kind, 'time', 'gives', 'many', kind] as const;
      lines.push(tell(isKept ? 6.6 : 4, figures, SAYS.spreads, { K: kind }));
    }
    return lines;
  });
}

export function perilsTold(teller: Teller): Told[] {
  const { design } = teller;
  const against = actsOf(design).filter(
    ({ who, whom, why, isCost }) =>
      why === 'peril' && who !== YOU && whom !== YOU && !isCost,
  );
  const foes = design.kinds.flatMap((_, kind) => {
    const isFoe =
      killersOf(teller).includes(kind) ||
      against.some(({ who }) => who === kind);
    return isFoe ? (goingTold(teller, 5.2, kind) ?? []) : [];
  });
  const rival = rivalOf(design);
  const returned = rival === undefined ? null : goingTold(teller, 7.1, rival);
  return [
    ...(returned === null ? [] : [returned]),
    ...deathsTold(teller),
    ...against.map((act) => actTold(teller, act.isFatal ? 7.2 : 6, act)),
    ...wakeTold(teller),
    ...foes,
    ...increaseTold(teller),
    ...design.losses.map((loss) => lossTold(teller, loss)),
  ];
}
