import { pick } from '@/kernel/shared/lib/collections';

import { CRITIC_SEED, PAD, pressing } from '@/arcade/entities/game';

import { expertsHands } from './experts-hands';
import type { Held } from './held';
import type { Cast } from './holding';
import type { Heard, Play } from './machine';
import { type Hands, sessionOf } from './session';

/** The most seconds one frame makes up for: a page that slept does not play on without its player. */
const LONGEST_FRAME = 0.2;

/** What the glass says when a round is won that the critic's best could not win. */
const FEAT = 'THE EXPERT NEVER DID THAT';

type PlayOf = {
  heard: Heard;
  seed: number;
  /** What plays instead of whoever holds the panel; null for them. */
  hands: Hands<Cast> | null;
};

/** The hands of whoever holds the panel, who are asked at every tick and press whenever they like. */
function handsOn() {
  const { note, presses } = pressing();
  let held = 0;
  /** What has been held at any time since the last tick. */
  let since = 0;
  return {
    presses,
    hold: (input: number): void => {
      held = input;
      since |= input;
    },
    /** A tap shorter than a tick is a press all the same. */
    hands: (): number => {
      const input = held | (since & PAD.button);
      since = 0;
      note(input);
      return input;
    },
  };
}

function playOf(held: Held, { heard, seed, hands }: PlayOf): Play {
  const { acts, verdicts } = held;
  /** Whether winning `act` is more than the critic's best could do: it was shown the first time round alone. */
  const isUnbeaten = (act: Cast, round: number): boolean =>
    hands === null &&
    round <= acts.length &&
    verdicts.get(act)?.fault === 'hopeless';
  const session = sessionOf({
    acts,
    voiceOf: ({ sound }) => heard && sound.play(heard.context, heard.out),
    seed,
    areDoorsAlike: hands !== null,
    hasCards: hands === null,
    says: {
      won: (act, round) => (isUnbeaten(act, round) ? FEAT : act.words.won),
      lost: ({ words }) => words.lost,
    },
  });
  const panel = handsOn();
  let isFeat = false;
  /** Whether the expert, whose moves are for one time round, has none left. */
  const isShown = (): boolean => {
    const { status, round } = session.standing();
    if (status === 'playing' || !acts.includes(session.act())) return false;
    return status === 'lost' || round >= acts.length;
  };
  return {
    frame: (seconds, input, glass) => {
      panel.hold(input);
      session.run(Math.min(seconds, LONGEST_FRAME), hands ?? panel.hands);
      const { status, round } = session.standing();
      isFeat ||= status === 'won' && isUnbeaten(session.act(), round);
      session.paint(glass);
    },
    ...pick(session, 'standing', 'ticks', 'isLost', 'dispose'),
    ...pick(panel, 'presses'),
    seed,
    isFeat: () => isFeat,
    isOver: hands === null ? session.isOver : isShown,
  };
}

/** Somebody's play, whose luck is their own. */
export const playedBy = (held: Held, heard: Heard, seed: number): Play =>
  playOf(held, { heard, seed, hands: null });

/** The critic's best round over again. */
export const playedByExpert = (held: Held, heard: Heard): Play =>
  playOf(held, { heard, seed: CRITIC_SEED, hands: expertsHands(held) });
