import type { Voice } from '../model/conduct';
import { makingOf, type SoundOf } from '../model/making';
import { calling } from './calling';
import { liveDeck } from './live';

/** One machine's sound, made once and played as often as asked. */
export type Soundtrack = {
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

/** The sound of a machine that holds a design, by its dice; nothing is made until it is first asked for. */
export function soundOf(of: SoundOf): Soundtrack {
  const madeAt = makingOf(of);
  return {
    play: (context, out) =>
      madeAt(context.sampleRate).playOn(liveDeck(context, out)),
    call: (context, out, seconds) =>
      calling(madeAt(context.sampleRate).calls, context, out, seconds),
  };
}
