import type { Aim, KindId } from '../../../design';
import { type Act, actsOf, effectOf, secondsOf } from '../../reading';
import { WINS, WINS_BY } from '../config/sayings';
import { type Teller, type Told, verbOf } from './teller';

/** Nothing is needed more than to know what is wanted. */
const NEEDED = 10;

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

function noneTold(teller: Teller, { of }: AimOf<'none'>): Told {
  const { design, tell } = teller;
  const [act] = aimActs(teller);
  if (act?.whom === of && act.into !== null) {
    const figures = ['all', act.into, 'gives', 'round'] as const;
    const said = { do: verbOf(teller, act) };
    return tell(NEEDED, figures, WINS_BY.turned, { K: of }, said);
  }
  const cover = design.kinds.findIndex(
    (kind) => kind.form === 'tile' && kind.shoved && kind.role === 'quarry',
  );
  if (cover !== -1 && act?.whom !== of) {
    const figures = ['all', of, 'meets', cover, 'gives', 'round'] as const;
    return tell(NEEDED, figures, WINS_BY.covered, { K: of, W: cover });
  }
  const figures = ['all', of, 'gone', 'gives', 'round'] as const;
  return tell(NEEDED, figures, WINS.none, { K: of });
}

function tallyTold(teller: Teller, { count: n }: AimOf<'tally'>): Told {
  const { tell } = teller;
  const [act] = aimActs(teller);
  if (act === undefined) {
    return tell(
      NEEDED,
      ['many', 'points', 'gives', 'round'],
      WINS_BY.points,
      {},
      { n },
    );
  }
  const { who, whom, into, terms } = act;
  if (who === whom) {
    const figures = ['many', whom, 'meets', whom, 'gives', 'round'] as const;
    return tell(NEEDED, figures, WINS_BY.crashed, {}, { n });
  }
  if (isPlace(teller, who)) {
    const isSorted = terms === 'same-hue';
    const met = isSorted ? 'colour' : 'meets';
    const figures = ['many', whom, met, who, 'gives', 'round'] as const;
    const pattern = isSorted ? WINS_BY.sorted : WINS_BY.there;
    return tell(NEEDED, figures, pattern, { K: whom, Q: who }, { n });
  }
  if (into !== null) {
    const figures = ['many', into, 'gives', 'round'] as const;
    const said = { n, do: verbOf(teller, act) };
    return tell(NEEDED, figures, WINS_BY.turnedSome, { K: whom }, said);
  }
  const figures = ['many', whom, 'gone', 'gives', 'round'] as const;
  return tell(NEEDED, figures, WINS.tally, { K: whom }, { n });
}

/** What the round is won by. */
export function aimTold(teller: Teller): Told {
  const { design, tell } = teller;
  const { aim } = design;
  switch (aim.want) {
    case 'none': {
      return noneTold(teller, aim);
    }
    case 'tally': {
      return tallyTold(teller, aim);
    }
    case 'many': {
      const figures = ['many', aim.of, 'gives', 'round'] as const;
      return tell(NEEDED, figures, WINS.many, { K: aim.of }, { n: aim.count });
    }
    case 'last': {
      const n = secondsOf(aim.ticks);
      return tell(NEEDED, ['time', 'gives', 'round'], WINS.last, {}, { n });
    }
    case 'band': {
      const { of, least, most, ticks } = aim;
      const figures = ['many', of, 'time', 'gives', 'round'] as const;
      const said = { least, most, n: secondsOf(ticks) };
      return tell(NEEDED, figures, WINS.band, { K: of }, said);
    }
    case 'cover': {
      const figures = ['many', aim.of, 'gives', 'round'] as const;
      const n = Math.round(aim.share * 100);
      return tell(NEEDED, figures, WINS.cover, { K: aim.of }, { n });
    }
    case 'apart': {
      const { left, right } = aim;
      const figures = [left, 'left', right, 'right', 'gives', 'round'] as const;
      return tell(NEEDED, figures, WINS.apart, { K: left, Q: right });
    }
    case 'together': {
      const figures = ['all', aim.of, 'together', 'gives', 'round'] as const;
      return tell(NEEDED, figures, WINS.together, { K: aim.of });
    }
    case 'joined': {
      const { from, to, by } = aim;
      const figures = [from, by, to, 'gives', 'round'] as const;
      return tell(NEEDED, figures, WINS.joined, { K: from, Q: to, W: by });
    }
    case 'penned': {
      const figures = ['all', aim.of, 'shut', 'gives', 'round'] as const;
      return tell(NEEDED, figures, WINS.penned, { K: aim.of });
    }
    case 'order': {
      const by = orderedBy(teller) ?? 0;
      const figures = [by, 'meets', 'order', aim.of, 'gives', 'round'] as const;
      return tell(NEEDED, figures, WINS.order, { K: aim.of });
    }
    default: {
      throw new TypeError(`Not an aim: ${JSON.stringify(aim satisfies never)}`);
    }
  }
}
