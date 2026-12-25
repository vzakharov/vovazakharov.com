import { type Design, type KindId, type Rule, YOU } from '../../../design';
import type { Cast } from '../../casting';
import type { Act } from '../../reading';
import { fill } from '../../speech';
import { HARMS, SAYS, YOU_DO } from '../config/sayings';
import type { CardLine, Sign } from '../model/line';

/** A line, and how badly the player needs it. */
export type Told = CardLine & { need: number };

/** What a line speaks of, by the names its pattern has for it. */
export type Named = Readonly<Record<string, KindId | readonly KindId[]>>;
export type Said = Readonly<Record<string, string | number>>;

/** Whoever is telling a design's rules: what they are, and who is who in it. */
export type Teller = {
  design: Design;
  cast: Cast;
  tell: (
    need: number,
    figures: ReadonlyArray<KindId | Sign>,
    pattern: string,
    named?: Named,
    said?: Said,
  ) => Told;
};

export const tellerOf = (design: Design, cast: Cast): Teller => ({
  design,
  cast,
  tell: (need, figures, pattern, named = {}, said = {}) => {
    const subjects = Object.entries(named).map(([slot, kinds]) => [
      slot,
      [kinds].flat().flatMap((kind) => cast.subjects[kind] ?? []),
    ]);
    return {
      need,
      shows: figures.map((figure) =>
        typeof figure === 'number' ? { kind: figure } : { sign: figure },
      ),
      says: fill(pattern, {
        meter: cast.theme.meter,
        ...Object.fromEntries(subjects),
        ...said,
      }),
    };
  },
});

const MET: Record<Rule['terms'], Sign> = {
  any: 'meets',
  above: 'above',
  dashing: 'dash',
  behind: 'behind',
  'same-hue': 'colour',
  'other-hue': 'meets',
};

/** The verb for one's doing that to another. */
export function verbOf(
  { cast }: Teller,
  { who, whom, into, terms }: Act,
): string {
  if (into !== null) return cast.turned(whom, into) ?? 'CHANGE';
  if (who !== YOU) {
    const { figure = 'person' } = cast.subjects[who] ?? {};
    return cast.feud(who, whom) ?? HARMS[figure];
  }
  if (terms === 'above') return 'CRUSH';
  return terms === 'dashing' ? 'HIT' : 'TAKE';
}

/** What one does to another, and what comes of it. */
export function actTold(teller: Teller, need: number, act: Act): Told {
  const { who, whom, into, terms, isFatal } = act;
  const { tell } = teller;
  const met = [who, MET[terms], whom, 'gives'] as const;
  if (isFatal) {
    return tell(need, [...met, 'death'], SAYS.costs, { W: who, K: whom });
  }
  const figures = [...met, into ?? 'gone'] as const;
  if (who === whom) {
    return into === null
      ? tell(need, figures, SAYS.crashes, { K: whom })
      : tell(need, figures, SAYS.wrecks, { K: whom, Q: into });
  }
  const pattern = who === YOU ? YOU_DO[terms] : SAYS.does;
  const said = { do: verbOf(teller, act) };
  return tell(need, figures, pattern, { W: who, K: whom }, said);
}
