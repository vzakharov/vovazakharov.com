import type { Glass } from '@/arcade/shared/glass';
import { PAD } from '@/arcade/shared/pad';
import type { CanEnd } from '@/arcade/entities/game';
import type { Listing, Picture } from '@/arcade/features/picture';

import type { Handled } from '../../play';

/** What comes of a score put on a machine: the table it is on, or what the glass says of its being refused. */
type Outcome = Listing | string;

/** What a machine asks of whoever has just played it. */
export type Offer = {
  /** What the glass says under the score. */
  asks: string;
  /**
   * Puts the score on the machine; rejects where nobody answered, for it to be
   * tried again. Null where it cannot be, and the glass asks nothing and only
   * tells.
   */
  record: (() => Promise<Outcome>) | null;
};

/** What goes on on a machine's glass, under its stick and button, until it is over. */
export type Passing = Handled & CanEnd;

/** Seconds a question hears nothing: whoever is still hammering the button has not read it. */
const DEAF = 0.5;

/** Seconds without a touch after which the machine is anybody's again. */
const PATIENCE = { asks: 20, waits: Infinity, tells: 5 };

type Stage = keyof typeof PATIENCE;

/** What stands over a score the glass asks or tells about. */
const OVER_SCORE = 'HIGH SCORE';

/** What the glass says where nobody answered. */
const UNHEARD = 'NO ANSWER: TRY AGAIN';

/** What the button answers, the harmless one lit first. */
const ANSWERS = ['NO', 'YES'];

/** Asks by `offer` whether `score` is to stay on the machine of `picture`, and puts it there or not by the machine's own stick and button. */
export function recordingOf(
  picture: Picture,
  score: number,
  { asks, record }: Offer,
): Passing {
  let stage: Stage | 'over' = record === null ? 'tells' : 'asks';
  let told: Outcome = asks;
  /** Whether nobody answered, and what the glass says is to try again. */
  let isUnheard = false;
  let chosen = 0;
  /** Seconds since the glass began to say what it does, and since anybody touched the panel. */
  let shownFor = 0;
  let idleFor = 0;
  /** What was held a frame ago: all there is, for nothing held from before to count as a press. */
  let held = -1;

  const turnTo = (next: Stage | 'over'): void => {
    stage = next;
    [chosen, shownFor, idleFor] = [0, 0, 0];
  };
  const put = (): void => {
    if (record === null) return;
    turnTo('waits');
    const hear = (heard: Outcome | null): void => {
      isUnheard = heard === null;
      told = heard ?? UNHEARD;
      turnTo('tells');
    };
    record().then(hear, () => {
      hear(null);
    });
  };
  const choose = (pressed: number): void => {
    const sideways = PAD.left | PAD.right | PAD.up | PAD.down;
    if ((pressed & sideways) !== 0) chosen = 1 - chosen;
    if ((pressed & PAD.button) === 0) return;
    if (chosen === 1) put();
    else turnTo('over');
  };

  const goOn = (seconds: number, input: number): void => {
    const pressed = input & ~held;
    held = input;
    if (stage === 'over') return;
    shownFor += seconds;
    idleFor = input === 0 ? idleFor + seconds : 0;
    if (idleFor > PATIENCE[stage]) {
      turnTo('over');
      return;
    }
    if (shownFor < DEAF) return;
    if (stage === 'asks') choose(pressed);
    else if (stage === 'tells' && (pressed & PAD.button) !== 0) {
      turnTo(isUnheard ? 'asks' : 'over');
    }
  };

  const paint = (glass: Glass): void => {
    const isAsking = stage === 'asks';
    const says = isAsking ? asks : stage === 'waits' ? 'ONE MOMENT' : told;
    if (typeof says !== 'string') {
      picture.paint({ show: 'scores', ...says, seconds: shownFor }, glass);
      return;
    }
    picture.paint(
      {
        show: 'asks',
        title: OVER_SCORE,
        says: [String(score), says],
        choices: isAsking ? ANSWERS : [],
        chosen,
        seconds: shownFor,
      },
      glass,
    );
  };

  return {
    frame: (seconds, input, glass) => {
      goOn(seconds, input);
      paint(glass);
    },
    isOver: () => stage === 'over',
  };
}
