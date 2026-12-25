import { pick } from '@/kernel/shared/lib/collections';
import type { Seeded, WithText } from '@/kernel/shared/typings';

import type { WithScore } from '@/arcade/shared/table';

import { gameOf, TELL_NOBODY } from '../../engine';
import { type Designed, designsOf } from './designs';
import { playthroughOf } from './playthrough';
import { type Pressed, pressesRead } from './presses';
import type { WithGame } from './run';
import { completeScript, readScript, spellScript } from './script';

/** An act nobody looks at. */
export type Bare = WithGame & { inside: Bare | null };

/** The acts of `designs`, to be played and not seen. */
export const bareOf = (designs: readonly Designed[]): Bare[] =>
  designs.map(({ design, inside }) => ({
    game: gameOf(design),
    inside: inside === null ? null : (bareOf([inside])[0] ?? null),
  }));

/** A play as it was told of: the sentence of its game, its seed, and what was pressed `until` a tick of it. */
export type Log = WithText & Seeded & Pressed & { until: number };

/** What came of a play: its score, and whether it was played to its last life. */
export type Outcome = WithScore & { isLost: boolean };

/** How many ticks are run between two stops: some ten milliseconds of them. */
const SLICE = 1000;

/**
 * Plays `log` over again to learn what came of it, stopping every so often for
 * whoever has others to attend to. Null where its sentence says no game, or
 * says it in other words than the grammar's own, which a machine never does.
 */
export function* outcomeOf(log: Log): Generator<void, Outcome | null> {
  const { text, seed, presses, until } = log;
  const reading = readScript(text);
  if (reading.unknown.length > 0) return null;
  const script = completeScript(reading);
  if (!('acts' in script) || spellScript(script) !== text) return null;
  const designs = designsOf(script);
  if (designs === null) return null;
  const play = playthroughOf({ acts: bareOf(designs), seed, hasCards: true });
  const next = pressesRead(presses);
  while (play.ticks() < until && !play.isLost()) {
    play.tick(next(), TELL_NOBODY);
    if (play.ticks() % SLICE === 0) yield;
  }
  return { ...pick(play.standing(), 'score'), isLost: play.isLost() };
}
