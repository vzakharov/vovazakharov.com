import { pick } from '@/kernel/shared/lib/collections';
import type { Seeded, Ticked, WithText } from '@/kernel/shared/typings';

import type { WithScore } from '@/arcade/shared/scores';

import { gameOf, TELL_NOBODY, type WithGame } from '../../engine';
<<<<<<< HEAD
import { type Designed, gameSaid } from './designs';
import { playthroughOf } from './playthrough';
import { pressesRead, type Replayable } from './presses';
import { spellScript } from './script';
=======
import { type Designed, designsOf } from './designs';
import { playthroughOf, type Ticks } from './playthrough';
import { type Hands, pressesRead, type Replayable } from './presses';
import { completeScript, readScript, spellScript } from './script';
>>>>>>> origin/main

/** An act nobody looks at. */
export type Bare = WithGame & { inside: Bare | null };

/** The acts of `designs`, to be played and not seen. */
export const bareOf = (designs: readonly Designed[]): Bare[] =>
  designs.map(({ design, inside }) => ({
    game: gameOf(design),
    inside: inside === null ? null : (bareOf([inside])[0] ?? null),
  }));

/** What a play is run over again from, and for how long. */
export type Replay = Replayable & Ticked;

/** What came of a play: its score, and whether it was played to its last life. */
export type Outcome = WithScore & { isLost: boolean };

/** A play run over again, by nobody who looks at it, as far as it is known. */
export type Rerun = Ticks & {
  /** Runs on up to `until` ticks from its beginning, or until it is lost. */
  runTo: (until: number) => void;
  /** What has come of it so far. */
  outcome: () => Outcome;
};

/**
 * The play of `text` from `seed` by what `hands` hold. Null where the sentence
 * says no game, or says it in other words than the grammar's own, which a
 * machine never does.
 */
<<<<<<< HEAD
export function* outcomeOf(replay: Replay): Generator<void, Outcome | null> {
  const { text, seed, presses, ticks } = replay;
  const said = gameSaid(text);
  if (!('designs' in said) || spellScript(said) !== text) return null;
  const acts = bareOf(said.designs);
  const play = playthroughOf({ acts, seed, hasCards: true });
  const next = pressesRead(presses);
  while (play.ticks() < ticks && !play.isLost()) {
    play.tick(next(), TELL_NOBODY);
    if (play.ticks() % SLICE === 0) yield;
  }
  return { ...pick(play.standing(), 'score'), isLost: play.isLost() };
=======
export function rerunOf(
  { text, seed }: WithText & Seeded,
  hands: Hands,
): Rerun | null {
  const reading = readScript(text);
  if (reading.unknown.length > 0) return null;
  const script = completeScript(reading);
  if (!('acts' in script) || spellScript(script) !== text) return null;
  const designs = designsOf(script);
  if (designs === null) return null;
  const play = playthroughOf({ acts: bareOf(designs), seed, hasCards: true });
  return {
    runTo: (until) => {
      while (play.ticks() < until && !play.isLost())
        play.tick(hands(), TELL_NOBODY);
    },
    ...pick(play, 'ticks'),
    outcome: () => ({
      ...pick(play.standing(), 'score'),
      isLost: play.isLost(),
    }),
  };
}

/** What came of `replay`, run at one go; null where `rerunOf` is. */
export function outcomeOf(replay: Replay): Outcome | null {
  const rerun = rerunOf(replay, pressesRead(replay.presses));
  if (rerun === null) return null;
  rerun.runTo(replay.ticks);
  return rerun.outcome();
>>>>>>> origin/main
}
