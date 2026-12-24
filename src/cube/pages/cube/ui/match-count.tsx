import { fillSlots } from '@/kernel/shared/i18n';

import type { Matchbox } from '@/cube/shared/backend-protocol';

import type COPY from '../config/messages/en.json';
import { matchesLeft } from '../lib/slots';
import classes from './match-count.module.scss';
import type { WithBoxOut } from './use-matchboxes';

type MatchCountProps = WithBoxOut & {
  boxes: readonly Matchbox[];
  copy: (typeof COPY)['inventory']['matchbox'];
};

/** The matches in the box in the hands, over all the player has, as a shooter tells rounds. */
export function MatchCount({ boxes, out, copy }: MatchCountProps) {
  const count = matchesLeft(boxes, out);
  if (count === null) return null;
  const { left, total } = count;
  return (
    <p className={classes['count']}>
      <svg className={classes['match']} viewBox="0 0 10 24" aria-hidden>
        <path
          d="M5 11V23"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M5 1C7.6 4 8 5.6 8 7.4a3 3 0 0 1-6 0C2 5.6 2.4 4 5 1Z"
          fill="currentColor"
        />
      </svg>
      <span aria-hidden>
        <span className={classes['left']}>{left}</span>/{total}
      </span>
      <span className={classes['unseen']}>
        {fillSlots(copy.counted, { left, total })}
      </span>
    </p>
  );
}
