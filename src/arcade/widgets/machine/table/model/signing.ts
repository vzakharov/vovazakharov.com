import type { Glass } from '@/arcade/shared/glass';
import { INITIALS, type Row, SIGNED_WITH } from '@/arcade/shared/scores';
import { type CanEnd, PAD } from '@/arcade/entities/game';
import type { Picture } from '@/arcade/features/picture';

import type { Handled } from '../../play';

/** What comes of a score put on a machine: the table it is on, or what the glass says of its being refused. */
type Outcome = readonly Row[] | string;

/** What a machine asks of whoever has just played it. */
export type Offer = {
  /** What the glass says under the score. */
  asks: string;
  /** What it is signed with until others are set, `SIGNED_WITH` of them. */
  letters: string;
  /**
   * Puts the score on the machine, signed `who`; rejects where nobody answered,
   * for it to be tried again. Null where it cannot be, and the glass asks
   * nothing and only tells.
   */
  record: ((who: string) => Promise<Outcome>) | null;
};

/** A score being put on a machine, or not, by its own stick and button. */
export type Signing = Handled & CanEnd;

/** Seconds a question hears nothing: whoever is still hammering the button has not read it. */
const DEAF = 0.5;

/** Seconds without a touch after which the machine is anybody's again. */
const PATIENCE = { asks: 20, signs: 40, waits: Infinity, tells: 5 };

/** Seconds a stick is held before a letter runs on, and between two of them then. */
const RUNS_AFTER = 0.4;
const RUNS_EVERY = 0.1;

type Stage = keyof typeof PATIENCE;

/** What stands over a score the glass asks or tells about. */
const OVER_SCORE = 'HIGH SCORE';

/** What the glass says where nobody answered. */
const UNHEARD = 'NO ANSWER: TRY AGAIN';

/** What the button answers, the harmless one lit first. */
const ANSWERS = ['NO', 'YES'];

const letterAfter = (letter: string, by: number): string => {
  const at = INITIALS.indexOf(letter) + by + INITIALS.length;
  return INITIALS.charAt(at % INITIALS.length);
};

/** Asks by `offer` whether `score` is to stay on the machine of `picture`, and has it signed. */
export function signingOf(
  picture: Picture,
  score: number,
  { asks, letters, record }: Offer,
): Signing {
  let signed = letters;
  let stage: Stage | 'over' = record === null ? 'tells' : 'asks';
  let told: Outcome = asks;
  /** Whether nobody answered, and what the glass says is to try again. */
  let isUnheard = false;
  let chosen = 0;
  /** Seconds since the glass began to say what it does, and since anybody touched the panel. */
  let shownFor = 0;
  let idleFor = 0;
  /** Seconds the stick has been held up or down, and how far a letter has run on by that. */
  let heldFor = 0;
  let ran = 0;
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
    record(signed).then(hear, () => {
      hear(null);
    });
  };
  const choose = (pressed: number): void => {
    const sideways = PAD.left | PAD.right | PAD.up | PAD.down;
    if ((pressed & sideways) !== 0) chosen = 1 - chosen;
    if ((pressed & PAD.button) !== 0) turnTo(chosen === 1 ? 'signs' : 'over');
  };
  /** How many letters on the stick goes this frame: one for a press, and more while it is held. */
  const turned = (seconds: number, input: number, pressed: number): number => {
    const way =
      Number((input & PAD.up) !== 0) - Number((input & PAD.down) !== 0);
    if (way === 0 || (pressed & (PAD.up | PAD.down)) !== 0) {
      [heldFor, ran] = [0, 0];
      return way;
    }
    heldFor += seconds;
    const due = Math.floor(Math.max(0, heldFor - RUNS_AFTER) / RUNS_EVERY);
    const more = due - ran;
    ran = due;
    return way * more;
  };
  const sign = (seconds: number, input: number, pressed: number): void => {
    const by = turned(seconds, input, pressed);
    const letter = letterAfter(signed.charAt(chosen), by);
    signed = signed.slice(0, chosen) + letter + signed.slice(chosen + 1);
    if ((pressed & PAD.left) !== 0) chosen = Math.max(0, chosen - 1);
    if ((pressed & PAD.right) !== 0)
      chosen = Math.min(SIGNED_WITH - 1, chosen + 1);
    if ((pressed & PAD.button) === 0) return;
    if (chosen === SIGNED_WITH - 1) put();
    else chosen += 1;
  };

  const goOn = (seconds: number, input: number): void => {
    const pressed = input & ~held;
    held = input;
    if (stage === 'over') return;
    shownFor += seconds;
    idleFor = input === 0 ? idleFor + seconds : 0;
    if (idleFor > PATIENCE[stage]) turnTo('over');
    else if (stage === 'signs') sign(seconds, input, pressed);
    else if (shownFor >= DEAF && stage === 'asks') choose(pressed);
    else if (
      shownFor >= DEAF &&
      stage === 'tells' &&
      (pressed & PAD.button) !== 0
    ) {
      turnTo(isUnheard ? 'signs' : 'over');
    }
  };

  const paint = (glass: Glass): void => {
    const scene = { show: 'asks', seconds: shownFor, chosen } as const;
    const worth = String(score);
    switch (stage) {
      case 'asks': {
        const says = [worth, asks];
        picture.paint(
          { ...scene, headline: OVER_SCORE, says, choices: ANSWERS },
          glass,
        );
        break;
      }
      case 'signs': {
        const says = [worth, 'STICK SETS A LETTER, BUTTON THE NEXT'];
        const headline = 'SIGN IT';
        const choices = Array.from({ length: SIGNED_WITH }, (_, at) =>
          signed.charAt(at),
        );
        picture.paint({ ...scene, headline, says, choices }, glass);
        break;
      }
      case 'waits': {
        const says = [worth, 'ONE MOMENT'];
        picture.paint({ ...scene, headline: signed, says, choices: [] }, glass);
        break;
      }
      case 'tells':
      case 'over': {
        if (typeof told !== 'string') {
          // Of two rows alike the later is the one just signed.
          const own = told.findLastIndex(
            (row) => row.who === signed && row.score === score,
          );
          picture.paint(
            { show: 'scores', scores: told, own, seconds: shownFor },
            glass,
          );
          break;
        }
        const says = [worth, told];
        picture.paint(
          { ...scene, headline: OVER_SCORE, says, choices: [] },
          glass,
        );
        break;
      }
      default: {
        throw new TypeError(`No such stage: ${String(stage satisfies never)}`);
      }
    }
  };

  return {
    frame: (seconds, input, glass) => {
      goOn(seconds, input);
      paint(glass);
    },
    isOver: () => stage === 'over',
  };
}
