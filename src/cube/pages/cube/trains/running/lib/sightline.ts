/** How far along its tunnel a train is seen, and sees: as far as that goes straight. */
import type { WithAlong } from '@/scene/shared/lib/plane';

import {
  crossingAt,
  type Service,
  type Spot,
  type TrainAt,
} from '@/cube/entities/world';

/** How far to either side of a tunnel's middle one may be and still see along it, in rooms. */
const CLEAR = 0.7;

/** How far to the right of the way `way` from `from` a spot is, and how far ahead. */
const offFrom = (
  from: Spot,
  [east, south]: Spot,
  to: Spot,
): readonly [ahead: number, right: number] => {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  return [dx * east + dy * south, dy * east - dx * south];
};

/** A place along a line, in rooms `by` which one stands, and which way along it one looks. */
type Looking = WithAlong & {
  line: Service['line'];
  toward: TrainAt['heading'];
  by: Spot;
};

/** How many rooms ahead of `looking` the line stays in sight of who looks the way `way`, `most` at the most. */
export function straightAhead(
  { line, along, toward, by }: Looking,
  way: Spot,
  most: number,
): number {
  for (let gone = 1; gone <= most; gone += 1) {
    const middle = crossingAt(line, along + toward * gone).at;
    const [, right] = offFrom(by, way, middle);
    if (Math.abs(right) > CLEAR) return gone - 1;
  }
  return most;
}

/** Whether an eye at `eye` sees all along the line to `looking`, no more than `most` rooms off. */
export function isInSight(looking: Looking, eye: Spot, most: number): boolean {
  const { by, line, along, toward } = looking;
  const far = Math.hypot(eye[0] - by[0], eye[1] - by[1]);
  if (far > most) return false;
  const way: Spot = [(eye[0] - by[0]) / far, (eye[1] - by[1]) / far];
  if (straightAhead(looking, way, Math.floor(far)) < Math.floor(far))
    return false;
  const there = crossingAt(line, along + toward * far).at;
  return Math.hypot(eye[0] - there[0], eye[1] - there[1]) < 2;
}
