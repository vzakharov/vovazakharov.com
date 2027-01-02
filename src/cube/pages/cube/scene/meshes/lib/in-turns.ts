import type { Stepped } from '@/arcade/shared/steps';

/** How many milliseconds of its work a turn of the page's thread has: several turns, and what else a frame takes, go into one frame. */
const TURN_MS = 4;

/** What `work` comes to, done between the page's frames rather than in the way of one. */
export async function inTurns<T>(work: Stepped<T>): Promise<T> {
  const until = performance.now() + TURN_MS;
  while (performance.now() < until) {
    const step = work.next();
    if (step.done === true) return step.value;
  }
  await new Promise<void>((resolve) => {
    setTimeout(resolve);
  });
  return inTurns(work);
}
