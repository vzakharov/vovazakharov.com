import { pick } from '@/kernel/shared/lib/collections';

import { CRITIC_SEED } from '@/arcade/entities/game';

import { expertsHands } from './attract';
import type { Heard, Held, Play } from './machine';
import { type Hands, sessionOf } from './session';

/** The most seconds one frame makes up for: a page that slept does not play on without its player. */
const LONGEST_FRAME = 0.2;

/** What the glass says when a round is won that the critic's best could not win. */
const FEAT = 'THE EXPERT NEVER DID THAT';

type PlayOf = {
  heard: Heard;
  seed: number;
  /** What plays instead of whoever holds the panel; null for them. */
  hands: Hands | null;
};

function playOf(held: Held, { heard, seed, hands }: PlayOf): Play {
  const { game, picture, sound, words, verdict } = held;
  // The critic was shown the first round alone.
  const isUnbeaten = hands === null && verdict?.fault === 'hopeless';
  const session = sessionOf({
    game,
    picture,
    voice: heard && sound.play(heard.context, heard.out),
    seed,
    says: {
      ...words,
      won: (round) => (isUnbeaten && round === 1 ? FEAT : words.won),
    },
  });
  const isWon = (): boolean => {
    const { round, status } = session.standing();
    return round > 1 || status === 'won';
  };
  return {
    frame: (seconds, input, glass) => {
      session.run(Math.min(seconds, LONGEST_FRAME), hands ?? input);
      session.paint(glass);
    },
    ...pick(session, 'standing', 'dispose'),
    isFeat: () => isUnbeaten && isWon(),
    isOver:
      hands === null
        ? session.isOver
        : () => session.standing().status !== 'playing',
  };
}

/** Somebody's play, whose luck is their own. */
export const playedBy = (held: Held, heard: Heard, seed: number): Play =>
  playOf(held, { heard, seed, hands: null });

/** The critic's best round over again. */
export const playedByExpert = (held: Held, heard: Heard): Play =>
  playOf(held, { heard, seed: CRITIC_SEED, hands: expertsHands(held) });
