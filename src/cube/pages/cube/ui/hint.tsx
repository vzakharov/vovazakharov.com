import type { ReactNode } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import { cx } from '@/kernel/shared/lib/class-names';
import type { WithChildren } from '@/kernel/shared/typings';

import type { Said } from '@/cube/features/player';

import type { MatchesPrompt } from '../lib/matches-prompt';
import classes from './cube.module.scss';
import type { WithCubles } from './cubles-mark';
import { FineTag, type MatchesCopy, MatchesLine } from './matches-line';
import type { PillCopy, PillPrompt } from './pill-prompt';

type HintProps = WithCubles &
  WithChildren & {
    /** What there is to show of matches, null where there is nothing. */
    prompt: MatchesPrompt | null;
    pill: PillPrompt | null;
    /** Whether the hands are before the eyes, which the line then goes under. */
    isHandsUp: boolean;
    copy: { pill: PillCopy; matches: MatchesCopy };
    /** A question's answers, each named by its key or by what it does. */
    answers: Record<Said, string>;
    onAnswer: (said: Said) => void;
  };

/**
 * The line under the view that says what a press does, and the price tag over
 * it; `children` is the line where neither a pill nor a match has a say.
 */
export function Hint({
  prompt,
  pill,
  isHandsUp,
  copy,
  cubles,
  answers,
  onAnswer,
  children,
}: HintProps) {
  const { line, fine } = prompt ?? { line: null, fine: null };
  const answer = (said: Said) => (
    <button
      type="button"
      className={classes['key']}
      onClick={() => {
        onAnswer(said);
      }}
    >
      {answers[said]}
    </button>
  );
  const told = (): ReactNode => {
    if (pill === 'ask') {
      return fillSlots(copy.pill.ask, { yes: answer('yes'), no: answer('no') });
    }
    if (line !== null) {
      return <MatchesLine {...{ line, cubles }} copy={copy.matches} />;
    }
    return pill === null ? children : copy.pill[pill];
  };
  return (
    <>
      {fine !== null && <FineTag {...{ fine, cubles }} copy={copy.matches} />}
      <p
        className={cx(
          classes['hint'],
          (line !== null || isHandsUp) && classes['hintLow'],
        )}
        aria-live="polite"
      >
        {told()}
      </p>
    </>
  );
}
