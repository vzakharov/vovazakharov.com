import type { ReactNode } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';

import type { Said } from '@/cube/features/player';

import type { MatchesPrompt } from '../lib/matches-prompt';
import classes from './cube.module.scss';
import type { WithCubles } from './cubles-mark';
import { keyed } from './keyed';
import { type MatchesCopy, matchesLine, PriceTag } from './matches-line';
import { OwedTag, type WithWayBack } from './owed-tag';
import type { PillCopy, PillPrompt } from './pill-prompt';
import tagClasses from './tag.module.scss';
import { useTold, world } from './use-world';

type HintProps = WithCubles &
  WithWayBack & {
    /** What there is to show of matches, null where there is nothing. */
    prompt: MatchesPrompt | null;
    /** Whether a tax is told of here: nothing is over the walk. */
    isTaxRead: boolean;
    pill: PillPrompt | null;
    /** Whether the hands are before the eyes, which the line then goes under. */
    isHandsUp: boolean;
    copy: { pill: PillCopy; matches: MatchesCopy };
    /** A question's answers, each named by its key or by what it does. */
    answers: Record<Said, string>;
    onAnswer: (said: Said) => void;
    /** Hears that the player is done with the matchbox in their hands. */
    onAway: () => void;
    children: string;
  };

/**
 * The line under the view that says what a press does, and the tags over it: a
 * tax's, and under it the price of that press, since none may charge what is
 * not on the screen; `children` is the line where neither a pill nor a match
 * has a say.
 */
export function Hint({
  prompt,
  isTaxRead,
  onBack,
  pill,
  isHandsUp,
  copy,
  cubles,
  answers,
  onAnswer,
  onAway,
  children,
}: HintProps) {
  const { line, tag } = prompt ?? { line: null, tag: null };
  const told = useTold();
  const { tax, owed } = isTaxRead ? told : { tax: null, owed: null };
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
      return matchesLine(line, { copy: copy.matches, cubles }, (name) =>
        key(name, onAway),
      );
    }
    return keyed(pill === null ? children : copy.pill[pill]);
  };
  return (
    <>
      <div className={tagClasses['tags']}>
        {owed !== null && (
          <OwedTag
            key={owed.falls}
            {...{ owed, cubles, onBack }}
            copy={copy.matches}
          />
        )}
        {tax !== null && (
          <PriceTag
            key={tax.on}
            tag={tax}
            {...{ cubles }}
            copy={copy.matches}
            onShown={world.taxShown}
          />
        )}
        {tag !== null && <PriceTag {...{ tag, cubles }} copy={copy.matches} />}
      </div>
      <p
        className={cx(
          classes['hint'],
          (line !== null || isHandsUp) && classes['hintLow'],
        )}
        aria-live="polite"
      >
        {said()}
      </p>
    </>
  );
}
