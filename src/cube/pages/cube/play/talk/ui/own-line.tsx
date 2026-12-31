import type { ComponentProps, Ref } from 'react';

import type { Labeled } from '@/kernel/shared/typings';

import { Loudspeaker } from './loudspeaker';
import classes from './talk.module.scss';

/** What shows the player their microphone. */
export type MicShown = Labeled & {
  /** Whether it is open. */
  isOpen: boolean;
};

type OwnLineProps = MicShown & {
  ref: Ref<HTMLCanvasElement>;
  /** Whether anybody hears the player, and the words for that. */
  heard: ComponentProps<typeof Loudspeaker>;
};

/**
 * What the player says, in signs, as those near them see it: written at the
 * right by a pen that shows while the microphone is open, beside a loudspeaker
 * that is on while anybody hears it.
 */
export const OwnLine = ({ ref, label, isOpen, heard }: OwnLineProps) => (
  <div className={classes['line']}>
    <canvas ref={ref} aria-label={label} />
    {isOpen && (
      <>
        <span className={classes['pen']} aria-hidden />
        <Loudspeaker {...heard} />
      </>
    )}
  </div>
);
