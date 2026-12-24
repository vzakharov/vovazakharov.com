import { useEffect, useState } from 'react';

import classes from './footage.module.scss';

const two = (value: number): string => String(value).padStart(2, '0');

/** `at` as a recorder stamps it: the date and the time where the player is. */
const stamped = (at: Date): string => {
  const date = [at.getFullYear(), two(at.getMonth() + 1), two(at.getDate())];
  const time = [at.getHours(), at.getMinutes(), at.getSeconds()].map((part) =>
    two(part),
  );
  return `${date.join('-')} ${time.join(':')}`;
};

type FootageMarksProps = {
  /** What it calls recording. */
  rec: string;
};

/** What a recorder writes over its footage: `rec`, by a light that blinks, and the time. */
export function FootageMarks({ rec }: FootageMarksProps) {
  const [at, setAt] = useState(() => new Date());
  useEffect(() => {
    const ticking = setInterval(() => {
      setAt(new Date());
    }, 1000);
    return () => {
      clearInterval(ticking);
    };
  }, []);
  return (
    <div className={classes['marks']} aria-hidden>
      <span className={classes['rec']}>{rec}</span>
      <span>{stamped(at)}</span>
    </div>
  );
}
