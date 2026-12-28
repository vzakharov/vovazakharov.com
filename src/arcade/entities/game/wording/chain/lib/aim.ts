import { type Aim, type KindId, lapsOf, YOU } from '../../../design';
import { isOfButton, type Teller, type Told, verbOf } from '../../line';
import { type Act, actsOf, effectOf, rivalOf, secondsOf } from '../../reading';
import { TOUCHES, TOUCHES_ANYTHING, WINS, WINS_BY } from '../config/wins';

const isPlace = ({ design: { kinds } }: Teller, kind: KindId): boolean =>
  kinds[kind]?.role === 'place';

/** The acts that bring the aim on, or that it counts. */
export const aimActs = ({ design }: Teller): readonly Act[] => {
  const { aim } = design;
  const acts = actsOf(design).filter(
    ({ isCost, why }) => !isCost && why !== 'peril',
  );
  if (aim.want === 'tally') return acts.filter(({ isCounted }) => isCounted);
  const own = 'of' in aim ? acts.filter(({ whom }) => whom === aim.of) : [];
  return own.length > 0 ? own : acts.filter(({ why }) => why === 'aim');
};

/** Who meets the things that are to be met in order. */
export const orderedBy = ({ design: { rules } }: Teller): KindId | undefined =>
  rules.find((rule) => effectOf(rule, 'tally') !== undefined)?.a;

type AimOf<Want extends Aim['want']> = Extract<Aim, { want: Want }>;

/** Who does `act`, where that is somebody the player only sets on it. */
const setOn = (teller: Teller, { who }: Act): boolean =>
  who !== YOU && !isOfButton(teller, who);

function noneTold(teller: Teller, { of }: AimOf<'none'>): Told {
  const { design, want } = teller;
  const [act] = aimActs(teller);
  if (act?.whom === of && act.who !== of) {
    const figures =
      act.into === null
        ? (['all', of, 'gone', 'gives', 'round'] as const)
        : (['all', act.into, 'gives', 'round'] as const);
    const patterns = setOn(teller, act) ? WINS_BY.others : WINS_BY.yours;
    const said = { do: verbOf(teller, act) };
    return want(figures, patterns, { K: of, W: act.who }, said);
  }
  const cover = design.kinds.findIndex(
    (kind) => kind.form === 'tile' && kind.shoved && kind.role === 'quarry',
  );
  if (cover !== -1 && act === undefined) {
    const figures = ['all', of, 'meets', cover, 'gives', 'round'] as const;
    return want(figures, WINS_BY.covered, { K: of, W: cover });
  }
  const figures = ['all', of, 'gone', 'gives', 'round'] as const;
  return want(figures, WINS.none, { K: of });
}

function tallyTold(teller: Teller, { count: n }: AimOf<'tally'>): Told {
  const { want, design } = teller;
  const [act] = aimActs(teller);
  if (act === undefined) {
    return want(
      ['many', 'points', 'gives', 'round'],
      WINS_BY.points,
      {},
      { n },
    );
  }
  const { who, whom, into, terms } = act;
  if (who === whom) {
    const figures = ['many', whom, 'meets', whom, 'gives', 'round'] as const;
    return want(figures, WINS_BY.crashed, { K: whom }, { n });
  }
  if (isPlace(teller, who)) {
    const isSorted = terms === 'same-hue';
    const met = isSorted ? 'colour' : 'meets';
    const figures = ['many', whom, met, who, 'gives', 'round'] as const;
    const plain = rivalOf(design) === undefined ? 'there' : 'scored';
    const patterns = WINS_BY[isSorted ? 'sorted' : plain];
    return want(figures, patterns, { K: whom, Q: who }, { n });
  }
  const figures =
    into === null
      ? (['many', whom, 'gone', 'gives', 'round'] as const)
      : (['many', into, 'gives', 'round'] as const);
  const patterns = setOn(teller, act) ? WINS_BY.othersSome : WINS.tally;
  const said = { n, do: verbOf(teller, act) };
  return want(figures, patterns, { K: whom, W: who }, said);
}

export function aimTold(teller: Teller): Told {
  const { design, cast, speaker, want } = teller;
  const { aim, board } = design;
  switch (aim.want) {
    case 'none': {
      return noneTold(teller, aim);
    }
    case 'tally': {
      return tallyTold(teller, aim);
    }
    case 'many': {
      const figures = ['many', aim.of, 'gives', 'round'] as const;
      return want(figures, WINS.many, { K: aim.of }, { n: aim.count });
    }
    case 'last': {
      const n = secondsOf(aim.ticks);
      return want(['time', 'gives', 'round'], WINS.last, {}, { n });
    }
    case 'band': {
      const { of, least, most, ticks } = aim;
      const figures = ['many', of, 'time', 'gives', 'round'] as const;
      const said = { least, most, n: secondsOf(ticks) };
      return want(figures, WINS.band, { K: of }, said);
    }
    case 'cover': {
      const figures = ['many', aim.of, 'gives', 'round'] as const;
      const n = Math.round(aim.share * 100);
      return want(figures, WINS.cover, { K: aim.of }, { n });
    }
    case 'apart': {
      const { left, right } = aim;
      const figures = [left, 'left', right, 'right', 'gives', 'round'] as const;
      return want(figures, WINS.apart, { K: left, Q: right });
    }
    case 'together': {
      const figures = ['all', aim.of, 'together', 'gives', 'round'] as const;
      return want(figures, WINS.together, { K: aim.of });
    }
    case 'joined': {
      const { from, to, by } = aim;
      const figures = [from, by, to, 'gives', 'round'] as const;
      return want(figures, WINS.joined, { K: from, Q: to, W: by });
    }
    case 'penned': {
      const figures = ['all', aim.of, 'shut', 'gives', 'round'] as const;
      return want(figures, WINS.penned, { K: aim.of });
    }
    case 'order': {
      const by = orderedBy(teller) ?? YOU;
      const figures = [by, 'meets', 'order', aim.of, 'gives', 'round'] as const;
      const laps = board.plan === 'loop' ? lapsOf(design) : 1;
      if (by === YOU && laps > 1) {
        return want(figures, WINS_BY.laps, { K: aim.of }, { n: laps });
      }
      const patterns = by === YOU ? WINS.order : WINS_BY.ordered;
      const { figure = 'bell' } = cast.subjects[aim.of] ?? {};
      const said = {
        do: speaker.rolls.among('order', TOUCHES[figure] ?? TOUCHES_ANYTHING),
      };
      return want(figures, patterns, { K: aim.of, W: by }, said);
    }
    default: {
      throw new TypeError(`Not an aim: ${JSON.stringify(aim satisfies never)}`);
    }
  }
}
