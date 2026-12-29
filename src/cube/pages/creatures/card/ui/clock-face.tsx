import { restroomTime } from '@/cube/entities/world';

import type { WakingAt } from '../../waking';
import { COPY } from '../../words';
import classes from './clock-face.module.scss';

/** `hours` round a dial of twelve, about the middle of a face 100 across. */
const roundBy = (hours: number) => ({
  transform: `rotate(${String(30 * hours)} 50 50)`,
});

/** What the clock of a creature's restroom tells at an instant. */
export function ClockFace({ waking: { pace }, epochMs }: WakingAt) {
  const { oclock } = restroomTime(pace, { epochMs });
  return (
    <svg viewBox="0 0 100 100" className={classes['clock']}>
      <title>{COPY.clock}</title>
      <circle cx={50} cy={50} r={46} />
      {Array.from({ length: 12 }, (_, hour) =>
        hour % 3 === 0 ? (
          <path
            key={hour}
            d="M50 9v10"
            {...roundBy(hour)}
            className={classes['quarter']}
          />
        ) : (
          <path key={hour} d="M50 9v5" {...roundBy(hour)} />
        ),
      )}
      <path d="M50 54V27" {...roundBy(oclock)} className={classes['hours']} />
      <path
        d="M50 56V15"
        {...roundBy(12 * oclock)}
        className={classes['minutes']}
      />
    </svg>
  );
}
