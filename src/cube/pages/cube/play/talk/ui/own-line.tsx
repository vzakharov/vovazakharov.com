import type { Ref } from 'react';

import type { Labeled } from '@/kernel/shared/typings';

import classes from './talk.module.scss';

/** What shows the player their microphone. */
export type MicShown = Labeled & {
  /** Whether it is open. */
  isOpen: boolean;
};

type OwnLineProps = MicShown & { ref: Ref<HTMLCanvasElement> };

/**
 * What the player says, in signs, as those near them see it: written at the
 * right by a pen that shows while the microphone is open.
 */
export const OwnLine = ({ ref, label, isOpen }: OwnLineProps) => (
  <div className={classes['line']}>
    <canvas ref={ref} aria-label={label} />
    {isOpen && <span className={classes['pen']} aria-hidden />}
  </div>
);
