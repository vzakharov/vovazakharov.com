import type { Keeping } from '@/cube/shared/keeping';
import type { Pose } from '@/cube/entities/world';

import {
  type Bubble,
  type OnScreen,
  overBubble,
  talkersNear,
} from '../../../others';
import { naming, type VoiceTold } from '../lib/naming';

/** What the page says of voices, and where on the screen: over whose bubble it is about, null where that is out of view. */
export type SaysVoice = (told: VoiceTold | null, over: OnScreen | null) => void;

/** Has `setVoice` say whose voice there is to mute; `turn` mutes it, or everybody. */
export function voiceLine(keeping: Keeping, setVoice: SaysVoice) {
  const { told, turn } = naming(keeping);
  return {
    turn,
    /**
     * A frame of it, `at` seconds, on a screen `aspect` wide per unit of its
     * height: with `bubbles` up about an ear at `ear`, and seen from `eye`,
     * which at a machine is before its glass.
     */
    show: (
      bubbles: readonly Bubble[],
      [ear, eye]: readonly [ear: Pose, eye: Pose],
      at: number,
      aspect: number,
    ): void => {
      const line = told(talkersNear(ear, bubbles), at);
      const about = bubbles.find(({ badge }) => badge === line?.whose);
      setVoice(line, about ? overBubble(eye, about, aspect) : null);
    },
  };
}
