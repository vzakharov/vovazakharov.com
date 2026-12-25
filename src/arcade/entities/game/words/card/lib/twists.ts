import {
  type Effect,
  type KindId,
  NOTHING,
  type Rule,
  YOU,
} from '../../../design';
import { actsOf } from '../../reading';
import { EDGED, SAYS } from '../config/sayings';
import { killersOf } from './perils';
import { actTold, type Teller, type Told } from './teller';

/** Which of the two a rule's effect came from, where one of them is the player. */
const giverOf = ({ a, b }: Rule): KindId => (a === YOU ? b : a);

/** What comes of a meeting besides one's being the end of the other; null where it goes without saying. */
function effectTold(teller: Teller, rule: Rule, effect: Effect): Told | null {
  const { design, tell } = teller;
  const { a, b } = rule;
  const giver = giverOf(rule);
  switch (effect.do) {
    case 'meter': {
      if (effect.by <= 0) return null;
      const need = design.aim.want === 'last' ? 8.8 : 6.5;
      const figures = [a, 'meets', b, 'gives', 'time'] as const;
      return tell(need, figures, SAYS.gives, { K: giver });
    }
    case 'scare': {
      const foe = killersOf(teller).find(
        (kind) => design.kinds[kind]?.form === 'body',
      );
      if (foe === undefined) return null;
      const figures = [YOU, 'meets', giver, 'gives', foe, 'away'] as const;
      return tell(5.4, figures, SAYS.scares, { W: giver, K: foe });
    }
    case 'warp': {
      if (rule[effect.to] !== YOU) return null;
      const figures = [YOU, 'meets', giver, 'gives', 'warp'] as const;
      return tell(4.4, figures, SAYS.warps, { K: giver });
    }
    case 'flip': {
      const figures = [a, 'meets', b, 'gives', 'falls'] as const;
      return tell(4.4, figures, SAYS.flips, { K: giver });
    }
    case 'stun': {
      const [who, whom] = effect.to === 'b' ? [a, b] : [b, a];
      const figures = [who, 'meets', whom, 'gives', 'still'] as const;
      return tell(4.4, figures, SAYS.stuns, { W: who, K: whom });
    }
    case 'bring': {
      const { kind, at } = effect;
      const from = rule.does.flatMap((one) =>
        one.do === 'end' && rule[one.to] !== YOU ? [rule[one.to]] : [],
      )[0];
      const whole = from ?? giver;
      const figures = [whole, 'gone', 'gives', 'many', kind] as const;
      const pattern = at === 'here' ? SAYS.breaks : SAYS.brings;
      return tell(4.2, figures, pattern, { W: whole, K: kind });
    }
    case 'score': {
      if (rule.does.length > 1) return null;
      const figures = [a, 'meets', b, 'gives', 'points'] as const;
      return tell(2.5, figures, SAYS.scores, { K: giver });
    }
    case 'end':
    case 'turn':
    case 'tally':
    case 'fling':
    case 'bounce':
    case 'take':
    case 'cost':
    case 'grow': {
      return null;
    }
    default: {
      throw new TypeError(
        `Not an effect: ${JSON.stringify(effect satisfies never)}`,
      );
    }
  }
}

function lawsTold({ design: { laws, kinds }, tell }: Teller): Told[] {
  const lines: Told[] = [];
  const edged = EDGED[laws.edges];
  if (laws.edges === 'void' && edged !== null) {
    lines.push(tell(6.2, [YOU, 'meets', 'edge', 'gives', 'death'], edged));
  } else if (edged !== null) {
    lines.push(tell(3, ['edge', 'gives', 'edge'], edged));
  }
  if (laws.time === 'yours') {
    lines.push(tell(4.6, ['stick', 'gives', 'time'], SAYS.yours));
  }
  if (laws.closing > 0) {
    lines.push(tell(4.8, ['time', 'gives', 'edge', 'after', YOU], SAYS.closes));
  }
  const dug = kinds.findIndex((kind) => kind.form === 'tile' && kind.dug);
  if (dug > NOTHING) {
    const figures = [YOU, 'meets', dug, 'gives', 'gone'] as const;
    lines.push(tell(3.2, figures, SAYS.digs, { K: dug }));
  }
  return lines;
}

/** What is odd about the place, and what is good for something besides the aim. */
export function twistsTold(teller: Teller): Told[] {
  const { design } = teller;
  return [
    ...design.rules.flatMap((rule) =>
      rule.does.flatMap((effect) => effectTold(teller, rule, effect) ?? []),
    ),
    ...actsOf(design)
      .filter(({ why, isCost }) => why === 'means' && !isCost)
      .map((act) => actTold(teller, 4.1, act)),
    ...lawsTold(teller),
  ];
}
