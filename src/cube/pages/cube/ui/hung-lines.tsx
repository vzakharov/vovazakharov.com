import type { MatchesPrompt } from '../lib/matches-prompt';
import classes from './hung-lines.module.scss';
import { MatchboxRow, type WithPresses } from './matchbox-row';
import { PriceTag } from './matches-line';
import { OwedTag, type WithWayBack } from './owed-tag';
import { SpentLine, type WithTold } from './spent-line';
import { ToldLine, type WithHome } from './told-line';
import { useTold, world } from './use-world';

type HungLinesProps = WithWayBack &
  WithTold &
  WithHome &
  WithPresses & {
    /** What there is to show of matches, null where there is nothing. */
    prompt: MatchesPrompt | null;
    /** Whether a tax is told of here: nothing is over the walk. */
    isTaxRead: boolean;
    /** Whether what was paid is told over the walk: seen, indoors and with no menu on it. */
    isRead: boolean;
  };

/**
 * The lines over the view: the tags, a tax's and under it the price of a press,
 * since no press may charge what is not on the screen; then what comes up and
 * goes by itself.
 */
export function HungLines({
  prompt,
  isTaxRead,
  isRead,
  onBack,
  isHome,
  copy,
  told: toldCopy,
  cubles,
  andTax,
  ...boxes
}: HungLinesProps) {
  const told = useTold();
  const { tax, owed } = isTaxRead ? told : { tax: null, owed: null };
  const tag = prompt?.tag ?? null;
  const worded = { cubles, andTax, copy };
  return (
    <div className={classes['hung']}>
      <div className={classes['tags']}>
        {owed !== null && (
          <OwedTag key={owed.falls} {...{ owed, onBack }} {...worded} />
        )}
        {tax !== null && (
          <PriceTag
            key={tax.on}
            tag={tax}
            {...worded}
            onShown={world.taxShown}
          />
        )}
        {tag !== null && <PriceTag {...{ tag }} {...worded} />}
      </div>
      <ToldLine {...{ isHome }} copy={toldCopy} />
      {isRead && <SpentLine {...{ cubles }} told={toldCopy} />}
      <MatchboxRow {...boxes} />
    </div>
  );
}
