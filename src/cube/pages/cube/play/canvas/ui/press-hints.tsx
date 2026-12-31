import { pick } from '@/kernel/shared/lib/collections';

import { Hint, type Hinted, VoiceLine } from '../../prompts';
import type { WithWalk } from '../../reach';
import { type hintsWorded, pressHint } from './hints-worded';
import type { useReach } from './use-reach';

type PressHintsProps = Hinted &
  WithWalk &
  ReturnType<typeof useReach>['reached'] & {
    hints: ReturnType<typeof hintsWorded>;
    /** Whether a room's offer is open, which says itself what there is to press. */
    isOffered: boolean;
  };

/** The lines that say what a press does: of the hand, and to another player's voice. */
export function PressHints({
  pressing,
  voice,
  voiceRef,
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
      <VoiceLine
        ref={voiceRef}
        told={isOffered ? null : voice}
        copy={hints.voices}
        {...{ sceneRef, isHeld }}
      />
    </>
  );
}
