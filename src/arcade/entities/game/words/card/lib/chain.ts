import {
  type Aim,
  type Kind,
  type KindId,
  NOTHING,
  YOU,
} from '../../../design';
import { type Act, actsOf, secondsOf, turnsOf } from '../../reading';
import { SAYS } from '../config/sayings';
import { aimActs, aimTold, orderedBy } from './aim';
import { buttonTold, stickTold, wayTold } from './hand';
import { actTold, isOfButton, type Teller, type Told } from './teller';

/** What becomes of a thing that is only left alone. */
function ripeningTold({ design, tell }: Teller): Told[] {
  return design.kinds.flatMap((kind, from) => {
    if (kind.form === 'body' || kind.fades === undefined) return [];
    const { into, after } = kind.fades;
    if (into === NOTHING) return [];
    const isWanted = 'of' in design.aim && design.aim.of === into;
    const isRipening = turnsOf(design).some(
      (turn) => turn.isRipening && turn.from === from && turn.into === into,
    );
    const figures = [from, 'time', 'gives', into] as const;
    const patterns = isRipening ? SAYS.ripens : SAYS.lapses;
    const named = { K: from, Q: into };
    const n = secondsOf(after);
    return [tell(isWanted ? 9 : 4, figures, patterns, named, { n })];
  });
}

/** What ground is won by, where it is closed off. */
function enclosingTold({ design: { laws }, tell }: Teller): Told[] {
  const { trail, fills } = laws;
  if (fills === NOTHING) return [];
  const figures = [trail, 'meets', 'edge', 'gives', fills] as const;
  return [tell(9, figures, SAYS.encloses, { W: trail, K: fills })];
}

/** What is put over the edge, where that is the only end of it there is. */
function oustingTold({ design, tell }: Teller, acts: readonly Act[]): Told[] {
  const { aim, laws } = design;
  if (aim.want !== 'none' || laws.edges !== 'void' || acts.length > 0) {
    return [];
  }
  const { of } = aim;
  const figures = [of, 'meets', 'edge', 'gives', 'gone'] as const;
  return [tell(9, figures, SAYS.ousts, { K: of })];
}

/** Whether what is wanted comes of `kind` when it is left alone. */
const isSeed = (kind: Kind, aim: Aim): boolean =>
  kind.form === 'tile' && 'of' in aim && kind.fades?.into === aim.of;

/** The things the player has to have a way with for the aim to come about. */
function moved(teller: Teller, acts: readonly Act[]): readonly KindId[] {
  const { aim, kinds } = teller.design;
  const wanted: KindId[] = kinds.flatMap((kind, seed) =>
    isSeed(kind, aim) ? [seed] : [],
  );
  switch (aim.want) {
    case 'apart': {
      wanted.push(aim.left, aim.right);
      break;
    }
    case 'together':
    case 'penned': {
      wanted.push(aim.of);
      break;
    }
    case 'joined': {
      wanted.push(aim.by);
      break;
    }
    case 'order': {
      wanted.push(orderedBy(teller) ?? YOU);
      break;
    }
    case 'none': {
      const isPushed = kinds.findIndex(
        (kind) => kind.form === 'tile' && kind.shoved,
      );
      if (acts.length === 0 && isPushed !== -1) wanted.push(isPushed);
      break;
    }
    case 'many':
    case 'tally':
    case 'last':
    case 'band':
    case 'cover': {
      break;
    }
    default: {
      throw new TypeError(`Not an aim: ${JSON.stringify(aim satisfies never)}`);
    }
  }
  for (const { who, whom } of acts) {
    if (who === YOU) continue;
    const isMoved = isOfButton(teller, who) || wayTold(teller, 0, who) !== null;
    wanted.push(isMoved ? who : whom);
  }
  return [...new Set(wanted)];
}

/** Link by link from what the hand does to what the round is won by. */
export function chainTold(teller: Teller): Told[] {
  const acts = aimActs(teller);
  const agents = new Set([...acts.map(({ who }) => who), orderedBy(teller)]);
  /** What makes an agent fit for its work, or the thing fit for it. */
  const before = actsOf(teller.design).filter(
    ({ into, isCost, why }) =>
      !isCost && why === 'means' && into !== null && agents.has(into),
  );
  const steps = [...before, ...acts].filter(
    // What the aim's own line already shows.
    ({ who, isCounted }) =>
      !(isCounted && teller.design.kinds[who]?.role === 'place'),
  );
  const ways = [
    ...before.map(({ whom }) => whom),
    ...moved(teller, acts),
  ].flatMap((kind, nth) => wayTold(teller, nth === 0 ? 8.5 : 7.5, kind) ?? []);
  // What the floor does to a thing says what the stick does to the floor.
  const isSaid = teller.design.control === 'tilt' && ways.length > 0;
  return [
    ...(isSaid ? [] : [stickTold(teller)]),
    ...buttonTold(teller),
    ...ways,
    ...enclosingTold(teller),
    ...steps.map((act, nth) => {
      // What two of them leave when they meet does as they did.
      const isWreck = steps.some(
        ({ who, whom, into }) => who === whom && into === act.who,
      );
      return actTold(teller, isWreck || nth > 1 ? 6.8 : 9, act);
    }),
    ...oustingTold(teller, acts),
    ...ripeningTold(teller),
    aimTold(teller),
  ];
}
