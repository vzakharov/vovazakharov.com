import type { Pose } from '@/cube/entities/world';
import { aimOf, NONE_AROUND } from '@/cube/features/player';

import type { Known } from '../../../room';
import type { CubeScene } from '../../../scene';
import { type CubePlayHook, PLAY_HOOK, PLAY_INSTANT } from '../../../start';
import {
  drawn,
  type Reaching,
  type Scripted,
  signedBy,
  signFrom,
} from '../../reach';

/**
 * A walk driven by the play hook rather than the controls: its clock stopped
 * at `PLAY_INSTANT` until a script sets it, and each press it asks for resolved
 * once a frame has read it.
 */
export function scripted({ reach, unreach, offer }: Reaching) {
  let frozen = PLAY_INSTANT;
  /** A press the play hook asked for, resolved once a frame reads it. */
  let pressed: PromiseWithResolvers<void> | null = null;
  /** Whether a script's eye is out of doors, where no floor is underfoot. */
  let out = false;
  return {
    now: (): number => frozen,
    onFrame: (pose: Pose, _seconds: number, known: Known) => {
      if (out) unreach();
      else {
        const signed = signedBy(pose, known);
        const sign = signFrom(pose, known);
        const aim = aimOf(pose, { ...NONE_AROUND, shelf: null, sign });
        reach(pose, signed, aim);
        if (pressed !== null && aim?.at === 'sign' && signed !== null) {
          offer(signed);
        }
      }
      pressed?.resolve();
      pressed = null;
      return { pose, taken: null, moving: [] };
    },
    /** Hands `scene` to scripts as the play hook. */
    install: (
      { ready, setPose, setEye, adapter }: CubeScene,
      { setPill, setMatches, openInventory, carry }: Scripted,
    ): void => {
      const hook: CubePlayHook = {
        ready,
        setPose: async (...set) => {
          out = false;
          return setPose(...set);
        },
        setEye: async (...set) => {
          out = true;
          return setEye(...set);
        },
        setPill: drawn(setPill),
        setMatches: drawn(setMatches),
        openInventory: drawn(openInventory),
        carry: drawn(carry),
        adapter,
        setClock: (ms) => {
          frozen = ms;
        },
        press: async () => {
          pressed ??= Promise.withResolvers();
          return pressed.promise;
        },
      };
      Object.assign(globalThis, { [PLAY_HOOK]: hook });
    },
  };
}
