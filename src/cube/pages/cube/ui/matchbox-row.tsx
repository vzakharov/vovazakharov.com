import { useState } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';

import { keyed, slotKeyAt, SLOTS } from '../lib/slots';
import { MatchboxLabel } from './matchbox-label';
import classes from './matchboxes.module.scss';
import type { WithBoxes } from './use-matchboxes';

export type WithPresses = WithBoxes & {
  /** How many times a key was pressed for one, each showing the row anew. */
  presses: number;
};

/**
 * The matchboxes a key takes out, each with its key and how many matches are
 * in it, for as long as the row's fade lasts.
 */
export function MatchboxRow({ boxes, out, presses }: WithPresses) {
  /** The last press whose row is over: faded, or shown on a walk before this one. */
  const [faded, setFaded] = useState(presses);
  if (presses === faded) return null;
  return (
    <ol
      key={presses}
      className={classes['row']}
      onAnimationEnd={() => {
        setFaded(presses);
      }}
    >
      {keyed(boxes, out)
        .slice(0, SLOTS)
        .map(({ room, matches }, i) => (
          <li
            key={room}
            className={cx(classes['slot'], room === out && classes['slotOut'])}
            aria-current={room === out}
          >
            <MatchboxLabel foundIn={room} className={classes['label']} />
            <span className={classes['slotCount']}>{matches}</span>
            <kbd className={classes['slotKey']}>{slotKeyAt(i)}</kbd>
          </li>
        ))}
    </ol>
  );
}
