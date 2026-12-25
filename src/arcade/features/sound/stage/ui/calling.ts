import type { Calls, Making } from '../model/figures';
import type { Put } from '../model/tape';
import { liveDeck } from './live';

/** Seconds before a call is due that its making begins, and between two steps of it. */
const BEFORE = 5;
const EACH = 0.08;

/** Runs `then` once `context`'s clock has got to `until`, which it never does while it stands still; the answer calls it off. */
function waitOn(
  context: BaseAudioContext,
  out: AudioNode,
  until: number,
  then: () => void,
): () => void {
  const clock = new ConstantSourceNode(context, { offset: 0 });
  // Connected, since a node that nothing hears may never be run.
  clock.connect(out);
  const ended = (): void => {
    clock.disconnect();
    then();
  };
  clock.addEventListener('ended', ended);
  clock.start();
  clock.stop(Math.max(context.currentTime, until));
  return () => {
    clock.removeEventListener('ended', ended);
    clock.stop();
    clock.disconnect();
  };
}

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
  /** The context's own time when the shared clock is at 0. */
  const zero = context.currentTime - seconds;
  let callOff: (() => void) | null = null;

  const sound = (puts: readonly Put[], due: number): void => {
    for (const { samples, at, until } of puts) {
      const from = Math.max(deck.now(), due + at);
      const gone = Math.ceil((from - due - at) * context.sampleRate);
      if (gone >= samples.length || due + until <= from) continue;
      const left = gone === 0 ? samples : samples.slice(gone);
      const sounding = deck.over(left, from);
      if (Number.isFinite(until)) sounding.cut(due + until);
    }
  };
  const makeOn = (making: Making, nth: number): void => {
    const step = making.next();
    if (step.done === true) {
      sound(step.value, zero + first + nth * every);
      waitFor(nth + 1);
      return;
    }
    callOff = waitOn(context, out, deck.now() + EACH, () => {
      makeOn(making, nth);
    });
  };
  function waitFor(nth: number): void {
    const due = zero + first + nth * every;
    callOff = waitOn(context, out, due - BEFORE, () => {
      makeOn(figure(nth), nth);
    });
  }
  waitFor(Math.max(0, Math.floor((seconds - first) / every)));

  return () => {
    callOff?.();
    callOff = null;
    deck.stop();
  };
}
