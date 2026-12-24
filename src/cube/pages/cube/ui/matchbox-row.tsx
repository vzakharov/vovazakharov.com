import { cx } from '@/kernel/shared/lib/class-names';

import type { Matchbox } from '@/cube/shared/backend-protocol';

import { keyed, slotKeyAt, SLOTS } from '../lib/slots';
import { MatchboxLabel } from './matchbox-label';
import classes from './matchboxes.module.scss';
import type { WithBoxOut } from './use-matchboxes';

type MatchboxRowProps = WithBoxOut & {
  /** The player's matchboxes, in the order they found them. */
  boxes: readonly Matchbox[];
  /** How many times a key was pressed for one, each showing the row anew. */
  presses: number;
};

/**
 * The matchboxes a key takes out, each with its key and how many matches are
 * in it, for as long as the row's fade lasts.
 */
export function MatchboxRow({ boxes, out, presses }: MatchboxRowProps) {
  if (presses === 0) return null;
  return (
    <ol key={presses} className={classes['row']}>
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
