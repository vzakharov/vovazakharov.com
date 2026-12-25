import type { WithText } from '@/kernel/shared/typings';

import {
  everyAct,
  type Found,
  type Verdict,
  verdictOn,
  type Words,
} from '@/arcade/entities/game';
import type { Glyphs } from '@/arcade/features/picture';

import { type Cast, type Holding, holdingOf } from './holding';

/** What has been found out of a machine, in words a worker can be told. */
export type Known = WithText & {
  /** What it says of its acts, as `sayingsOf` has them. */
  sayings: readonly Words[];
  /** What the critic made of them; null until it has played them. */
  verdicts: Found['verdicts'] | null;
};

/** What a machine was found to hold, and all that shows it and sounds it. */
export type Held = Holding & {
  /** What the critic made of it; null until it has played it. */
  verdict: Verdict | null;
  /** What it made of each act and of what is behind its doors; none until then. */
  verdicts: ReadonlyMap<Cast, Verdict>;
};

export function heldOf(
  { text, sayings, verdicts }: Known,
  glyphs: Glyphs | null,
): Held {
  const holding = holdingOf(text, glyphs, sayings);
  if (!('game' in holding)) throw new Error(`Says no game: ${text}`);
  const seen = verdicts ?? [];
  const all = everyAct(holding.acts).flatMap((act, nth) => {
    const verdict = seen[nth];
    return verdict === undefined ? [] : [[act, verdict] as const];
  });
  return {
    ...holding,
    verdict: seen.length === 0 ? null : verdictOn(seen),
    verdicts: new Map(all),
  };
}
