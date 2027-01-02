import type { Ranged } from '@/kernel/shared/typings';

/** A curve's value at a second of a line. */
export type Key = readonly [at: number, value: number];

/** The pitch a throat only ticks at, in hertz, and how far off it one tick is from the next, in semitones. */
const TICKS_AT = 70;
const TICKS_STRAY = 2.5;

/** The seconds a throat takes to give, or to catch again, and one stray tick after another. */
const GIVES = 0.04;
const TICK = 0.03;

/** The pitch of a throat that gives at `from` and only ticks until `to`, in semitones over a voice at `hertz`. */
export function giving({ from, to }: Ranged, hertz: number): Key[] {
  const begins = from + GIVES;
  const ticks = 12 * Math.log2(TICKS_AT / hertz);
  return Array.from(
    { length: Math.max(1, Math.floor((to - begins) / TICK)) },
    (_, nth): Key => [
      begins + nth * TICK,
      ticks + (nth % 2 === 0 ? TICKS_STRAY : -TICKS_STRAY),
    ],
  );
}

/** What `keys`, in the order of time, come to at `t`: a straight line between two, level beyond. */
function valueAt(keys: readonly Key[], t: number): number {
  const after = keys.find(([at]) => at > t);
  const before = keys.findLast(([at]) => at <= t) ?? after;
  if (before === undefined) return 0;
  const [from, low] = before;
  const [to, high] = after ?? before;
  return to > from ? low + ((high - low) * (t - from)) / (to - from) : low;
}

/** The pitch `keys` give a voice at `hertz`, its throat only ticking over each of `spans`: it gives as one begins, and catches as that is over. */
export function creaking(
  keys: readonly Key[],
  spans: readonly Ranged[],
  hertz: number,
): Key[] {
  let all = [...keys];
  for (const { from, to } of spans) {
    const [sets, catches] = [from - GIVES / 2, to - GIVES / 2];
    const ticks = giving({ from: sets, to: catches }, hertz);
    const [ticked, low] = ticks.at(-1) ?? [sets, 0];
    const lifts = catches + GIVES;
    all = [
      ...all.filter(([at]) => at < sets),
      [sets, valueAt(all, sets)],
      ...ticks,
      [Math.max(ticked, catches), low],
      [lifts, valueAt(all, lifts)],
      ...all.filter(([at]) => at > lifts),
    ];
  }
  return all;
}
