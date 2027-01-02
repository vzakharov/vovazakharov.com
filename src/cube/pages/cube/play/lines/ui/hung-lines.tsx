import type { WithChildren } from '@/kernel/shared/typings';

import { useTold, world } from '@/cube/widgets/session';

import type { MatchesPrompt } from '../../../matches';
import { SpentLine, type WithTold } from '../../../sale';
import type { WithHome } from '../../../start';
import { MatchboxRow, type WithPresses } from '../../matchboxes';
import { PriceTag } from '../../prompts';
import classes from './hung-lines.module.scss';
import { OwedTag, type WithWayBack } from './owed-tag';
import { ToldLine } from './told-line';

/** What hangs over the view whatever else is open. */
export type Hung = WithWayBack &
  WithTold &
  WithHome &
  WithPresses & {
    /** What there is to show of matches, null where there is nothing. */
    prompt: MatchesPrompt | null;
    /** Whether what was paid is told of here. */
    isRead: boolean;
  };

type HungLinesProps = Hung &
  WithChildren & {
    /** Whether a tax is told of here: nothing is over the walk. */
    isTaxRead: boolean;
  };

/**
 * The lines over the view: the tags, a tax's and under it the price of a press,
 * since no press may charge what is not on the screen; then what comes up and
 * goes by itself, `children` among it.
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
  children,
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
      {children}
      {isRead && <SpentLine {...{ cubles }} told={toldCopy} />}
      <MatchboxRow {...boxes} />
    </div>
  );
}
