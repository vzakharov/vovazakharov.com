import type { Sized } from '@/kernel/shared/typings';

import type { Cornered, Square } from '@/scene/shared/lib/plane';

import type { Step } from '@/cube/entities/world';

import type { Shown, Trod, WithTrod } from './shown';

/** The share of a room's side that is lit: two rooms shut to each other show apart, whether or not a wall is drawn between them. */
const LIT = 0.7;

type Box = Cornered & Sized;

/** What of a room whose square is `at` lies between `from` and `to` of a side from its middle on `step`, as wide as what is lit of it and `spare` pixels more on every hand but the near one. */
function reach(
  { left, top, side }: Square,
  [dx, dy]: Step,
  [from, to]: readonly [from: number, to: number],
  spare = 0,
): Box {
  const [near, far] = [from * side, to * side + spare];
  const half = (side * LIT) / 2 + spare;
  const start = (way: number) =>
    side / 2 + (way === 0 ? -half : way > 0 ? near : -far);
  const long = (way: number) => (way === 0 ? 2 * half : far - near);
  return {
    left: left + start(dx),
    top: top + start(dy),
    width: long(dx),
    height: long(dy),
  };
}

/**
 * What of the rooms `shown` stood in, or only seen, is lit: the middle of each,
 * and the way between the middles of two open to each other. A way is as well
 * known as the lesser of its rooms.
 */
export function* litIn(shown: readonly Shown[], trod: Trod): Generator<Box> {
  for (const { at, trod: known, ways } of shown) {
    if (known === trod) yield reach(at, [1, 0], [-LIT / 2, LIT / 2]);
    for (const { step, passing, beyond } of ways) {
      const [dx, dy] = step;
      // Each way once, from the room west or north of it.
      if (dx + dy < 0 || passing !== 'open' || beyond === null) continue;
      const lesser = known === 'walked' ? beyond : known;
      if (lesser === trod) yield reach(at, step, [-LIT / 2, 1 + LIT / 2]);
    }
  }
}

/** Where a room's light starts to go out and where it is gone, as shares of its side from its middle. */
const GOES_OUT = [LIT / 2, 1 / 2] as const;

/** Light of a room that goes out towards an edge: all of it, `lit`; the part going out, `fading`; and the line from where it is whole to where it is gone. */
export type Fade = WithTrod & {
  lit: Box;
  fading: Box;
  line: readonly [x0: number, y0: number, x1: number, y1: number];
};

/** The light of the rooms `shown` that goes out towards the edges nobody has looked at. */
export function* fadesIn(shown: readonly Shown[]): Generator<Fade> {
  const [whole, gone] = GOES_OUT;
  for (const { at, trod, ways } of shown) {
    for (const { step, passing } of ways) {
      if (passing !== 'unlooked') continue;
      const [dx, dy] = step;
      const x = at.left + at.side / 2;
      const y = at.top + at.side / 2;
      const [from, to] = [whole * at.side, gone * at.side];
      yield {
        trod,
        lit: reach(at, step, [0, gone]),
        // A pixel more, or the smoothed rim of what is lit would be left.
        fading: reach(at, step, GOES_OUT, 1),
        line: [x + dx * from, y + dy * from, x + dx * to, y + dy * to],
      };
    }
  }
}
