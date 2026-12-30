import {
  type Design,
  type Effect,
  isSeenInPart,
  type KindId,
  NOTHING,
  type Rule,
  YOU,
} from '../../../design';
import { actTold, SAYS, type Teller, type Told } from '../../line';
import { actsOf } from '../../reading';
import { PAST_EDGE } from '../config/warnings';
import { killersOf } from './perils';

/** Which of the two a rule's effect came from, where one of them is the player. */
const giverOf = ({ a, b }: Rule): KindId => (a === YOU ? b : a);

/** Whether `kind` is somebody, and goes about: whoever has a mind to change. */
function isHunter({ kinds }: Design, kind: KindId): boolean {
  const shape = kinds[kind];
  return shape?.form === 'body' && shape.drive.do !== 'still';
}

/** What besides the player is gone when a rule has been through it. */
const endedIn = (rule: Rule): KindId | undefined =>
  rule.does.flatMap((effect) =>
    effect.do === 'end' && rule[effect.to] !== YOU ? [rule[effect.to]] : [],
  )[0];

/** What comes of a meeting besides one's being the end of the other; null where it goes without saying. */
function effectTold(teller: Teller, rule: Rule, effect: Effect): Told | null {
  const { design, tell } = teller;
  const { a, b, does } = rule;
  const giver = giverOf(rule);
  switch (effect.do) {
    case 'meter': {
      if (effect.by <= 0) return null;
      const need = design.aim.want === 'last' ? 8.8 : 6.5;
      const figures = [a, 'meets', b, 'gives', 'time'] as const;
      const spent = endedIn(rule) ?? giver;
      return a === YOU
        ? tell(need, figures, SAYS.gives, { K: giver })
        : tell(need, figures, SAYS.earns, { K: spent });
    }
    case 'scare': {
      const foe = killersOf(teller).find((kind) => isHunter(design, kind));
      if (foe === undefined) return null;
      const figures = [YOU, 'meets', giver, 'gives', foe, 'away'] as const;
      return tell(5.4, figures, SAYS.scares, { W: giver, K: foe });
    }
    case 'warp': {
      if (rule[effect.to] !== YOU) return null;
      const figures = [YOU, 'meets', giver, 'gives', 'warp'] as const;
      return tell(4.4, figures, SAYS.warps, { K: giver });
    }
    case 'enter': {
      const door = endedIn(rule) ?? giver;
      const figures = [YOU, 'meets', door, 'gives', 'warp'] as const;
      return tell(8.6, figures, SAYS.enters, { K: door });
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
      const whole = endedIn(rule) ?? giver;
      const figures = [whole, 'gone', 'gives', 'many', kind] as const;
      const pattern = at === 'here' ? SAYS.breaks : SAYS.brings;
      return tell(4.2, figures, pattern, { W: whole, K: kind });
    }
    case 'score': {
      if (does.length > 1) return null;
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

function lawsTold({ design: { laws, kinds, board }, tell }: Teller): Told[] {
  const lines: Told[] = [];
  const { edges, time, closesEvery } = laws;
  if (edges === 'void') {
    const figures = [YOU, 'meets', 'edge', 'gives', 'death'] as const;
    lines.push(tell(6.2, figures, PAST_EDGE.void));
  } else if (edges !== 'wall') {
    lines.push(tell(3, ['edge', 'gives', 'edge'], PAST_EDGE[edges]));
  }
  if (time === 'yours') {
    lines.push(tell(4.6, ['stick', 'gives', 'time'], SAYS.timed));
  }
  if (closesEvery > 0) {
    lines.push(tell(4.8, ['time', 'gives', 'edge', 'after', YOU], SAYS.closes));
  }
  if (isSeenInPart(board)) lines.push(tell(3.4, ['many', 'edge'], SAYS.goesOn));
  const dug = kinds.findIndex((kind) => kind.form === 'tile' && kind.dug);
  const bag = kinds.findIndex(
    (kind) => kind.form === 'tile' && kind.hangs !== undefined,
  );
  if (bag !== -1) {
    const figures =
      dug > NOTHING
        ? ([YOU, 'meets', dug, 'gives', bag, 'falls'] as const)
        : ([YOU, 'meets', bag, 'gives', bag, 'falls'] as const);
    const patterns = dug > NOTHING ? SAYS.undermines : SAYS.topples;
    lines.push(tell(6.6, figures, patterns, { K: bag }));
  }
  if (dug > NOTHING) {
    const figures = [YOU, 'meets', dug, 'gives', 'gone'] as const;
    lines.push(tell(3.2, figures, SAYS.digs, { K: dug }));
  }
  return lines;
}

/** What is odd about the place, and what is good for something besides the aim. */
export function twistsTold(teller: Teller): Told[] {
  const { rules } = teller.design;
  const gifts = rules.map((rule) => ({
    rule,
    told: rule.does.flatMap((effect) => effectTold(teller, rule, effect) ?? []),
  }));
  /** What is good for something, which says that it is to be touched. */
  const given = new Set(
    gifts.flatMap(({ rule, told }) =>
      rule.a === YOU && told.length > 0 ? [rule.b] : [],
    ),
  );
  return [
    ...gifts.flatMap(({ told }) => told),
    ...actsOf(teller.design)
      .filter(
        ({ who, whom, why, isCost }) =>
          why === 'means' && !isCost && !(who === YOU && given.has(whom)),
      )
      .map((act) => actTold(teller, 4.1, act)),
    ...lawsTold(teller),
  ];
}
