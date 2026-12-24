import type COPY from '../config/messages/en.json';
import classes from './hide-and-seek.module.scss';
import { Legend } from './legend';

export type WithCopy = { copy: typeof COPY };

type StartCardProps = WithCopy & {
  /** Whether the round begins in a room nobody else comes into. */
  isSafe: boolean;
  onStart: () => void;
};

/** What the game is and how it is played, before the first round. */
export function StartCard({ copy, isSafe, onStart }: StartCardProps) {
  return (
    <section className={classes['start']}>
      <h1>{copy.name}</h1>
      <p>{copy.about}</p>
      <p className={classes['byTouch']}>{copy.start.touch}</p>
      <p className={classes['byKeys']}>{copy.start.keys}</p>
      <p>{isSafe ? copy.start.home : copy.start.match}</p>
      <Legend copy={copy.legend} isShort />
      <button type="button" className={classes['button']} onClick={onStart}>
        {copy.start.start}
      </button>
    </section>
  );
}
