import type { Ref } from 'react';

import type { OnScreen } from '../../../others';
import classes from './hint.module.scss';
import { keyed, type Worded } from './keyed';

/** Has `line` stand `over` a place on the screen, as the walk does at every frame, past React. */
export function standOver(
  line: HTMLElement | null,
  [across, down]: OnScreen,
): void {
  line?.style.setProperty('--across', `${String(across * 100)}%`);
  line?.style.setProperty('--down', `${String(down * 100)}%`);
}

type HintOverProps = Worded & {
  /** What `standOver` places. */
  ref: Ref<HTMLParagraphElement>;
};

/** The line that says what a press does right over what it does it to, and follows it over the screen. */
export function HintOver({ ref, children }: HintOverProps) {
  return (
    <p ref={ref} className={classes['hintOver']} aria-live="polite">
      {keyed(children)}
    </p>
  );
}
