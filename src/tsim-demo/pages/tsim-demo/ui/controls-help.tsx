import classes from './tsim-demo.module.scss';

/** What the race is about and how to steer, by whichever hands you have. */
export function ControlsHelp() {
  return (
    <>
      First across this brain puts a word in the sky.{' '}
      <span className={classes['forKeys']}>
        Steer with <b>↑ ↓</b> or the mouse, jump over a spike with <b>space</b>{' '}
        or a click, hurry with <b>→</b> and hold back with <b>←</b>.
      </span>
      <span className={classes['forTouch']}>
        <b>Drag</b> to steer and <b>tap</b> to jump over a spike.
      </span>{' '}
      White spikes you jump over help you through the next neuron, black ones
      keep you there.
    </>
  );
}
