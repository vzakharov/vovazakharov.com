import type { Named } from '@/kernel/shared/typings';

import type { KindId, WithWords } from '@/arcade/entities/game';

import type { WithInkRow } from '../../canvas';
import type { Member, WithMember } from '../../cast';
import { type Inks, OUTERS, type Paints, paintsIn, ROW } from '../../colour';

/** Who a machine's game is about, and what they are painted in. */
export type Troupe = { cast: readonly Member[]; palette: Inks };

/** A thing with a game behind it, as the machine of the board it is on shows it. */
export type Outer = Named &
  WithMember & {
    /** The row of its own machine's inks it is painted from. */
    dyes: Paints;
  };

/** One as the game behind it shows it, in a row of its own inks. */
export type Lent = Outer & WithInkRow;

/** One of `kind` as its own machine has it; null for none. */
export function outerOf(
  { cast, palette, words }: Troupe & WithWords,
  kind: KindId | undefined,
): Outer | null {
  const member = kind === undefined ? undefined : cast[kind];
  if (member === undefined) return null;
  const { id } = member;
  return {
    member,
    dyes: paintsIn(palette, palette.rowOf(id)),
    name: words.names[id]?.one ?? '',
  };
}

/** The nearest of `outers`, each in its row. */
export const lentOf = (outers: readonly Outer[]): Lent[] =>
  outers
    .slice(-OUTERS)
    .map((outer, nth) => ({ ...outer, inkRow: ROW.outer + nth }));
