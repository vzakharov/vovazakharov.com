import type { Samples } from '../model/deck';
import type { Calls } from '../model/figures';
import { liveDeck } from './live';

/** Seconds before a call is due that it is made. */
const BEFORE = 0.4;

/**
 * Has a machine call through `out` as `calls` says, from `seconds` of the
 * shared clock on, one already begun joined where it has got to; the answer
 * stops it.
 */
export function calling(
  { every, first, figure }: Calls,
  context: BaseAudioContext,
  out: AudioNode,
  seconds: number,
): () => void {
  const deck = liveDeck(context, out);
  /** The context's own time at `at` of the shared clock. */
  const zero = context.currentTime - seconds;
  let waiting: ConstantSourceNode | null = null;
  let isStopped = false;

  const sound = (nth: number): void => {
    const samples: Samples = figure(nth, context.sampleRate);
    const due = zero + first + nth * every;
    const gone = Math.max(
      0,
      Math.ceil((deck.now() - due) * context.sampleRate),
    );
    if (gone < samples.length) {
      deck.over(samples.subarray(gone), Math.max(due, deck.now()));
    }
  };
  /** Waits by the context's clock, which stands still when nothing is heard. */
  const wait = (nth: number): void => {
    const until = Math.max(deck.now(), zero + first + nth * every - BEFORE);
    const clock = new ConstantSourceNode(context, { offset: 0 });
    waiting = clock;
    // Connected, since a node that nothing hears may never be run.
    clock.connect(out);
    clock.addEventListener('ended', () => {
      clock.disconnect();
      if (isStopped) return;
      sound(nth);
      wait(nth + 1);
    });
    clock.start();
    clock.stop(until);
  };
  wait(Math.max(0, Math.floor((seconds - first) / every)));

  return () => {
    if (isStopped) return;
    isStopped = true;
    waiting?.stop();
    waiting?.disconnect();
    deck.stop();
  };
}
