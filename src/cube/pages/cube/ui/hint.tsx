import type { ReactNode } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import { cx } from '@/kernel/shared/lib/class-names';
import type { WithChildren } from '@/kernel/shared/typings';

import type { Said } from '@/cube/features/player';

import type { MatchesPrompt } from '../lib/matches-prompt';
import type { WithTax } from '../lib/told';
import classes from './cube.module.scss';
import type { WithCubles } from './cubles-mark';
import { type MatchesCopy, matchesLine, PriceTag } from './matches-line';
import type { PillCopy, PillPrompt } from './pill-prompt';

type HintProps = WithCubles &
  WithTax &
  WithChildren & {
    /** What there is to show of matches, null where there is nothing. */
    prompt: MatchesPrompt | null;
    /** Hears that the tag of the `tax` has been up its while. */
    onTaxShown: () => void;
    pill: PillPrompt | null;
    /** Whether the hands are before the eyes, which the line then goes under. */
    isHandsUp: boolean;
    copy: { pill: PillCopy; matches: MatchesCopy };
    /** A question's answers, each named by its key or by what it does. */
    answers: Record<Said, string>;
    onAnswer: (said: Said) => void;
    /** Hears that the player is done with the matchbox in their hands. */
    onAway: () => void;
  };

/**
 * The line under the view that says what a press does, and the price tag over
 * it, that of a `tax` before any other; `children` is the line where neither a pill nor a match has a say.
 */
export function Hint({
  prompt,
  tax,
  onTaxShown,
  pill,
  isHandsUp,
  copy,
  cubles,
  answers,
  onAnswer,
  onAway,
  children,
}: HintProps) {
  const { line, tag: found } = prompt ?? { line: null, tag: null };
  const tag = tax ?? found;
  const key = (name: string, onPress: () => void) => (
    <button type="button" className={classes['key']} onClick={onPress}>
      {name}
    </button>
  );
  const answer = (said: Said) =>
    key(answers[said], () => {
      onAnswer(said);
    });
  const told = (): ReactNode => {
    if (pill === 'ask') {
      return fillSlots(copy.pill.ask, { yes: answer('yes'), no: answer('no') });
    }
    if (line !== null) {
      return matchesLine(line, copy.matches, (name) => key(name, onAway));
    }
    return pill === null ? children : copy.pill[pill];
  };
  return (
    <>
      {tag !== null && (
        <PriceTag
          key={tax === null ? 'price' : tax.on}
          {...{ tag, cubles }}
          copy={copy.matches}
          onShown={tax === null ? undefined : onTaxShown}
        />
      )}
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
