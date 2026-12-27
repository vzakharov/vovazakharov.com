import type { ReactNode } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';

import type { WithCubles } from '@/cube/entities/cuble';
import type { Said } from '@/cube/features/player';
import { useTold, world } from '@/cube/widgets/session';

import type { WithLine } from '../lib/matches-prompt';
import classes from './cube.module.scss';
import { keyed } from './keyed';
import { type MatchesCopy, matchesLine } from './matches-line';
import type { PillCopy, PillPrompt } from './pill-prompt';

type HintProps = WithCubles &
  WithLine & {
    pill: PillPrompt | null;
    /** Whether the hands are before the eyes, which the line then goes under. */
    isHandsUp: boolean;
    /** Whether they sit before a machine, whose glass the line soon leaves alone. */
    isSeated: boolean;
    copy: { pill: PillCopy; matches: MatchesCopy };
    /** A question's answers, each named by its key or by what it does. */
    answers: Record<Said, string>;
    onAnswer: (said: Said) => void;
    /** Hears that the player is done with the matchbox in their hands. */
    onAway: () => void;
    children: string;
  };

/**
 * The line under the view that says what a press does; `children` is the line
 * where neither a pill nor a match has a say.
 */
export function Hint({
  line,
  pill,
  isHandsUp,
  isSeated,
  copy,
  cubles,
  answers,
  onAnswer,
  onAway,
  children,
}: HintProps) {
  const key = (name: string, onPress: () => void) => (
    <button type="button" className={classes['key']} onClick={onPress}>
      {name}
    </button>
  );
  const answer = (said: Said) =>
    key(answers[said], () => {
      onAnswer(said);
    });
  const said = (): ReactNode => {
    if (pill === 'ask') {
      return keyed(copy.pill.ask, { yes: answer('yes'), no: answer('no') });
    }
    if (line !== null) {
      return matchesLine(line, { cubles, copy: copy.matches }, (name) =>
        key(name, onAway),
      );
    }
    return keyed(pill === null ? children : copy.pill[pill]);
  };
  return (
    <p
      className={cx(
        classes['hint'],
        (line !== null || isHandsUp) && classes['hintLow'],
      )}
<<<<<<< HEAD
      aria-live="polite"
    >
      {said()}
    </p>
=======
      {owed === null && tag !== null && (
        <PriceTag
          key={tax === null ? 'price' : tax.on}
          {...{ tag, cubles }}
          copy={copy.matches}
          onShown={tax === null ? undefined : world.taxShown}
        />
      )}
      <p
        className={cx(
          classes['hint'],
          (line !== null || isHandsUp || isSeated) && classes['hintLow'],
          isSeated && classes['hintBrief'],
        )}
        aria-live="polite"
      >
        {said()}
      </p>
    </>
>>>>>>> origin/main
  );
}
