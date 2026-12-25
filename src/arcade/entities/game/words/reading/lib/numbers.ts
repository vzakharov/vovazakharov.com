import {
  type Design,
  type Kind,
  type KindId,
  TICKS,
  YOU,
} from '../../../design';
import { turnsOf } from './acts';

/** The kinds that come of `kind`'s turning, or that it comes of. */
const originsOf = (design: Design, kind: KindId): readonly KindId[] =>
  turnsOf(design)
    .filter(({ into }) => into === kind)
    .map(({ from }) => from);

/** Whether more of `kind` come in than it begins with. */
function isBrought(design: Design, kind: KindId): boolean {
  const { rules, kinds, deed, laws, reactions } = design;
  return (
    rules.some(({ does }) =>
      does.some((effect) => effect.do === 'bring' && effect.kind === kind),
    ) ||
    kinds.some((other) => other.emits?.kind === kind) ||
    reactions.some(({ into }) => into.includes(kind)) ||
    (deed !== null && 'kind' in deed && deed.kind === kind) ||
    laws.trail === kind ||
    laws.fills === kind
  );
}

const isGrowing = (shape: Kind): boolean =>
  shape.form === 'tile' && shape.spreads !== undefined;

/** Whether there is only ever one of `kind`, so that it is THE wolf and not wolves. */
export function isSole(design: Design, kind: KindId): boolean {
  if (kind === YOU) return true;
  const shape = design.kinds[kind];
  if (shape === undefined || isBrought(design, kind)) return false;
  if (isGrowing(shape)) return false;
  const { stock, role } = shape;
  if (role === 'ground' || role === 'shot') return false;
  if (stock.place === 'everywhere' || stock.place === 'lattice') return false;
  if (stock.count === 1) return stock.more === 0;
  if (stock.count > 1 || stock.more > 0) return false;
  const origins = originsOf(design, kind);
  return (
    origins.length === 1 &&
    origins.every(
      (from) => design.kinds[from]?.stock.count === 1 && isSole(design, from),
    )
  );
}

/** So many ticks as whole seconds, and at least one. */
export const secondsOf = (ticks: number): number =>
  Math.max(1, Math.round(ticks / TICKS));
