import type COPY from '../config/messages/en.json';
import { clock, filled } from '../lib/worded';
import type { Playing } from './game';
import classes from './hide-and-seek.module.scss';
import type { WithPlayed } from './use-game';

type PlaybackProps = WithPlayed & {
  playing: Playing;
  copy: (typeof COPY)['playback'];
};

/** Pauses a round that is played back, and goes about in it. */
export function Playback({ playing, played, copy }: PlaybackProps) {
  const { passed, read, whole, isPaused, isTrue } = playing;
  const isReading = read < whole && passed >= read;
  const at = isReading
    ? filled(copy.reading, { read: clock(read), whole: clock(whole) })
    : filled(copy.passed, { passed: clock(passed), whole: clock(whole) });
  return (
    <div className={classes['playback']}>
      <button
        type="button"
        className={classes['button']}
        onClick={() => {
          played.pause(!isPaused);
        }}
      >
        {isPaused ? copy.play : copy.pause}
      </button>
      <input
        type="range"
        min={0}
        max={whole}
        step={0.1}
        value={passed}
        aria-label={copy.at}
        onChange={({ target }) => {
          played.goTo(target.valueAsNumber);
        }}
      />
      <output>{at}</output>
      <button
        type="button"
        className={classes['button']}
        onClick={played.again}
      >
        {copy.leave}
      </button>
      {!isTrue && <p>{copy.untrue}</p>}
    </div>
  );
}
