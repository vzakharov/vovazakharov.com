import { conduct, type Voice } from '../model/conduct';
import { type Made, makingOf, type SoundOf } from '../model/making';
import { calling } from './calling';
import { liveDeck } from './live';

/** One machine's sound, made once and played as often as asked. */
export type Sound = {
  /** From the coin on, through `out`. */
  play: (context: BaseAudioContext, out: AudioNode) => Voice;
  /**
   * What the machine calls to whoever passes, from `seconds` of the shared
   * clock on, the same for everybody; the answer stops it.
   */
  call: (
    context: BaseAudioContext,
    out: AudioNode,
    seconds: number,
  ) => () => void;
};

/** The sound of a machine that holds `design`, by its dice; nothing is made until it is first asked for. */
export function soundOf(of: SoundOf): Sound {
  const made: () => Made = makingOf(of);
  return {
    play: (context, out) => {
      const { rig, isBeaten } = made();
      return conduct(rig, liveDeck(context, out), isBeaten);
    },
    call: (context, out, seconds) =>
      calling(made().calls, context, out, seconds),
  };
}
