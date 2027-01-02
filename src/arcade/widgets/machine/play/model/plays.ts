import { pick } from '@/kernel/shared/lib/collections';

import { PAD } from '@/arcade/shared/pad';
import { pressing, type WithLuck } from '@/arcade/entities/game';
import type { Voice } from '@/arcade/features/sound';

import type { Cast, Held } from '../../holding';
import { expertsHands } from './experts-hands';
import type { Heard, Play, Playing } from './play';
import { type Hands, sessionOf } from './session';

/** The most seconds one frame makes up for: a page that slept does not play on without its player. */
const LONGEST_FRAME = 0.2;

/** What the glass says when a round is won that the critic's best could not win. */
const FEAT = 'THE EXPERT NEVER DID THAT';

/** What it says when a round is lost, and so many lives are left. */
const spared = (lives: number): string =>
  lives === 1 ? 'LAST LIFE' : `${String(lives)} LIVES LEFT`;

type PlayOf = WithLuck & {
  heard: Heard;
  hands: Hands<Cast>;
  /** Hears what is held on the panel. */
  hold?: (input: number) => void;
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

/** What a play of what is `held` plays and says, `isExpert` where the critic's own moves are shown. */
export function seatAt({ acts, verdicts }: Held, isExpert: boolean) {
  /** Whether winning `act` is more than the critic's best could do: it was shown the first time round alone. */
  const isUnbeaten = (act: Cast, round: number): boolean =>
    !isExpert &&
    round <= acts.length &&
    verdicts.get(act)?.fault === 'hopeless';
  return {
    isUnbeaten,
    seat: {
      acts,
      hasCards: !isExpert,
      says: {
        won: (act: Cast, round: number): string =>
          isUnbeaten(act, round) ? FEAT : act.words.victory,
        again: ({ words }: Cast, lives: number): string =>
          `${words.defeat} ${spared(lives)}`,
        lost: ({ words }: Cast): string => words.defeat,
      },
    },
  };
}

/** Begins an act's sound through `heard`. */
export const voiceIn = (heard: Heard, { sound }: Cast): Voice | null =>
  heard && sound.play(heard.context, heard.out);

function playOf(held: Held, { heard, seed, hands, hold }: PlayOf): Playing {
  const { acts } = held;
  const isExpert = seed === null;
  const { isUnbeaten, seat } = seatAt(held, isExpert);
  const session = sessionOf({
    ...seat,
    seed,
    voiceOf: (act) => voiceIn(heard, act),
  });
  let isFeat = false;
  /** Whether the expert, whose moves are for one time round, has none left. */
  const isShown = (): boolean => {
    const { status, nthRound } = session.standing();
    if (status === 'playing' || !acts.includes(session.act())) return false;
    return status === 'lost' || nthRound >= acts.length;
  };
  return {
    frame: (seconds, input, glass) => {
      hold?.(input);
      session.run(Math.min(seconds, LONGEST_FRAME), hands);
      const { status, nthRound } = session.standing();
      isFeat ||= status === 'won' && isUnbeaten(session.act(), nthRound);
      session.paint(glass);
    },
    ...pick(session, 'standing', 'ticks', 'isLost'),
    isFeat: () => isFeat,
    isOver: isExpert ? isShown : session.isOver,
    dispose: session.hush,
  };
}

/** Somebody's play, whose luck is their own. */
export function playedBy(held: Held, heard: Heard, seed: number): Play {
  const { presses, ...panel } = handsOn();
  const play = playOf(held, { heard, seed, ...panel });
  return { ...play, ...pick(held, 'text'), seed, presses };
}

/** The critic's best round over again. */
export const playedByExpert = (held: Held, heard: Heard): Playing =>
  playOf(held, { heard, seed: null, hands: expertsHands(held) });
