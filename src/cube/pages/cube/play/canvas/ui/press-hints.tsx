import type { RefObject } from 'react';

import { pick } from '@/kernel/shared/lib/collections';

import { Hint, type Hinted, HintOver } from '../../prompts';
import type { Walk, WithHold } from '../../reach';
import { type hintsWorded, pressHint, wayHint } from './hints-worded';
import type { useReach } from './use-reach';

type PressHintsProps = Hinted &
  WithHold &
  ReturnType<typeof useReach>['reached'] & {
    hints: ReturnType<typeof hintsWorded>;
    /** Whether a room's offer is open, which says itself what there is to press. */
    isOffered: boolean;
    sceneRef: RefObject<Walk | null>;
  };

/** The lines that say what a press does, under the view and over what it is about. */
export function PressHints({
  pressing,
  overRef,
  hints,
  isOffered,
  sceneRef,
  isHeld,
  ...hinted
}: PressHintsProps) {
  return (
    <>
      <Hint
        {...hinted}
        copy={hints}
        {...pick(hints, 'answers')}
        onAnswer={(said) => {
          sceneRef.current?.answer(said);
        }}
        onAway={() => {
          if (!isHeld()) sceneRef.current?.order('away');
        }}
      >
        {isOffered ? '' : pressHint(hints, pressing)}
      </Hint>
      <HintOver ref={overRef}>
        {isOffered ? '' : wayHint(hints, pressing.wayOver)}
      </HintOver>
    </>
  );
}
