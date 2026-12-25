import {
  type Aim,
  type Kind,
  type KindId,
  NOTHING,
  YOU,
} from '../../../design';
import {
  actTold,
  buttonTold,
  isOfButton,
  SAYS,
  stickTold,
  type Teller,
  type Told,
  wayTold,
} from '../../lines';
import { type Act, actsOf, secondsOf, turnsOf } from '../../reading';
import { aimActs, aimTold, orderedBy } from './aim';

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

/** Whom the player has to bring to the other, act by act, where neither is the player. */
const led = (teller: Teller, acts: readonly Act[]): readonly KindId[] =>
  acts.flatMap(({ who, whom }) => {
    if (who === YOU) return [];
    const isMoved = isOfButton(teller, who) || wayTold(teller, 0, who) !== null;
    return [isMoved ? who : whom];
  });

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
  return [...wanted, ...led(teller, acts)];
}

/** The acts that make things what `wanted` are, the furthest back first. */
function leadingTo(
  means: readonly Act[],
  wanted: readonly KindId[],
): readonly Act[] {
  const last = means.filter(
    ({ into }) => into !== null && wanted.includes(into),
  );
  if (last.length === 0) return [];
  const others = means.filter((act) => !last.includes(act));
  const needed = last.flatMap(({ who, whom }) => [who, whom]);
  return [...leadingTo(others, needed), ...last];
}

/** Whether `kind` makes for where it is wanted without being told. */
const isBound = ({ design }: Teller, acts: readonly Act[], kind: KindId) => {
  const shape = design.kinds[kind];
  if (shape?.form !== 'body' || shape.drive.do !== 'chase') return false;
  const { whom: goal } = shape.drive;
  return acts.some(({ who, whom }) => whom === kind && who === goal);
};

/** Link by link from what the hand does to what the round is won by. */
export function chainTold(teller: Teller): Told[] {
  const { aim, kinds, control } = teller.design;
  const wanted = aimActs(teller);
  const all = actsOf(teller.design).filter(({ isCost }) => !isCost);
  // Where the thing wanted goes by itself, the work is to keep it from harm.
  const guarding =
    aim.want === 'tally'
      ? all.filter(({ why, isCounted }) => why === 'aim' && !isCounted)
      : [];
  const acts = [...wanted, ...guarding];
  const before = leadingTo(
    all.filter(({ why }) => why === 'means'),
    [...acts.flatMap(({ who, whom }) => [who, whom]), orderedBy(teller) ?? YOU],
  );
  const steps = [...before, ...acts].filter(
    // What the aim's own line already shows.
    ({ who, isCounted }) =>
      !(isCounted && (aim.want === 'order' || kinds[who]?.role === 'place')),
  );
  const met = [...new Set([...led(teller, before), ...moved(teller, acts)])];
  // A thing made of another goes about as that one did.
  const isSame = (kind: KindId): boolean =>
    before.some(({ whom, into }) => into === kind && met.includes(whom));
  const ways = met
    .filter((kind) => !isSame(kind))
    .flatMap((kind, nth) => {
      const need = nth === 0 ? 8.5 : 7.5;
      return (
        wayTold(teller, isBound(teller, wanted, kind) ? 6 : need, kind) ?? []
      );
    });
  // What the floor does to a thing says what the stick does to the floor.
  const isSaid = control === 'tilt' && ways.length > 0;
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
