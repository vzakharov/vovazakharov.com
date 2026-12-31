import { type Ref, useEffect, useState } from 'react';

import { Loudspeaker } from '@/cube/features/talk';

import type { COPY } from '../../../copy';
import type { OnScreen } from '../../../others';
import { bindHold, heldBy, tapOrHold } from '../../holding';
import type { WithWalk } from '../../reach';
import type { Turned, VoiceTold } from '../../voices';
import { keyed } from './keyed';
import classes from './voice-line.module.scss';

/** The key that mutes whoever is named, or, held, everybody; by position. */
const VOICE_KEY = 'KeyX';

/** Has `line` stand `over` a place on the screen, or at its own under the view where there is none: at every frame, so past React. */
export function standOver(
  line: HTMLElement | null,
  over: OnScreen | null,
): void {
  if (line === null) return;
  const { style } = line;
  if (over === null) {
    style.removeProperty('--across');
    style.removeProperty('--down');
    return;
  }
  const [across, down] = over;
  style.setProperty('--across', `${String(across * 100)}%`);
  style.setProperty('--down', `${String(down * 100)}%`);
}

type VoiceLineProps = WithWalk & {
  /** What `standOver` places. */
  ref: Ref<HTMLParagraphElement>;
  told: VoiceTold | null;
  copy: (typeof COPY)['voices'];
};

/**
 * The line that says who is talking, over their bubble where that is in view,
 * and what mutes them: the key it names, or a tap on the line itself. Either,
 * held, mutes everybody.
 */
export function VoiceLine({
  ref,
  told,
  copy,
  sceneRef,
  isHeld,
}: VoiceLineProps) {
  const [held] = useState(() => {
    const turn = (what: Turned) => (): void => {
      if (!isHeld()) sceneRef.current?.turnVoice(what);
    };
    return tapOrHold(turn('named'), turn('everybody'));
  });
  useEffect(() => bindHold(VOICE_KEY, held), [held]);

  const said = ({ says, whose, isBrief }: VoiceTold) => {
    const slots = whose === null ? {} : { name: whose };
    if (!isBrief) return keyed(copy[says], slots);
    const isOn = says !== 'muted';
    const loudspeaker = (
      <Loudspeaker
        {...{ isOn }}
        label={isOn ? copy.on : copy.off}
        className={classes['loudspeaker']}
      />
    );
    return keyed(copy.brief, { ...slots, loudspeaker });
  };
  return (
    <p ref={ref} className={classes['line']} aria-live="polite">
      {told !== null && (
        <button
          type="button"
          className={classes['said']}
          tabIndex={-1}
          {...heldBy(held)}
        >
          {said(told)}
        </button>
      )}
    </p>
  );
}
