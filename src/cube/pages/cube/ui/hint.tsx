import type { ReactNode } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';

import type { WithCubles } from '@/cube/entities/cubles';
import type { Said } from '@/cube/features/player';
import { useTold, world } from '@/cube/widgets/session';

import type { MatchesPrompt } from '../lib/matches-prompt';
import classes from './cube.module.scss';
import { keyed } from './keyed';
import { type MatchesCopy, matchesLine, PriceTag } from './matches-line';
import { OwedTag, type WithWayBack } from './owed-tag';
import type { PillCopy, PillPrompt } from './pill-prompt';

type HintProps = WithCubles &
  WithWayBack & {
    /** What there is to show of matches, null where there is nothing. */
    prompt: MatchesPrompt | null;
    /** Whether a tax is told of here: nothing is over the walk. */
    isTaxRead: boolean;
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
 * The line under the view that says what a press does, and the price tag over
 * it, that of a tax before any other; `children` is the line where neither a
 * pill nor a match has a say.
 */
export function Hint({
  prompt,
  isTaxRead,
  onBack,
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
  const { line, tag: found } = prompt ?? { line: null, tag: null };
  const told = useTold();
  const { tax, owed } = isTaxRead ? told : { tax: null, owed: null };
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
      {owed !== null && (
        <OwedTag
          key={owed.falls}
          {...{ owed, cubles, onBack }}
          copy={copy.matches}
        />
      )}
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
  );
}
