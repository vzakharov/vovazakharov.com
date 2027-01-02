import type { Corner } from '../../grid';

/** A line of a town's: its corners in turn, each a border from the last. */
export type Line = {
  corners: readonly Corner[];
  /** Which of them, by their places in `corners`, have a station. */
  stops: ReadonlySet<number>;
};

/** How many borders apart stations are at the least, but where lines meet. */
const APART = 2;

/**
 * Where a line has stations: at its ends, a town's side among them, where it
 * meets another, and between those no nearer than `APART` borders to the next.
 */
export function stopsOf(
  corners: readonly Corner[],
  isShared: (corner: Corner) => boolean,
): Set<number> {
  const stops = new Set(
    [...corners.keys()].filter(
      (nth) =>
        nth === 0 || nth === corners.length - 1 || isShared(corners[nth] ?? -1),
    ),
  );
  for (const nth of corners.keys()) {
    const around = Array.from(
      { length: 2 * APART - 1 },
      (_, by) => nth + by - APART + 1,
    );
    if (!around.some((one) => stops.has(one))) stops.add(nth);
  }
  return stops;
}

/** `line` from its last corner to its first. */
const turnedRound = ({ corners, stops }: Line): Line => ({
  corners: corners.toReversed(),
  stops: new Set([...stops].map((nth) => corners.length - 1 - nth)),
});

/** Two lines, and a corner each has an end at. */
type Meeting = { one: Line; other: Line; meetAt: Corner };

/** The two as one line, its stations where theirs were. */
function joinedOn({ one, other, meetAt }: Meeting): Line {
  const before = one.corners.at(-1) === meetAt ? one : turnedRound(one);
  const after = other.corners[0] === meetAt ? other : turnedRound(other);
  const gone = before.corners.length - 1;
  return {
    corners: [...before.corners, ...after.corners.slice(1)],
    stops: new Set([
      ...before.stops,
      ...[...after.stops].map((nth) => gone + nth),
    ]),
  };
}

const isEndOf = ({ corners }: Line, corner: Corner): boolean =>
  corners[0] === corner || corners.at(-1) === corner;

/** The first two of `lines` to join, if any are. */
function meetingOf(lines: readonly Line[]): Meeting | null {
  const at = new Map<Corner, Line[]>();
  for (const line of lines)
    for (const corner of line.corners)
      at.set(corner, [...(at.get(corner) ?? []), line]);
  for (const [meetAt, met] of at) {
    if (!met.every((line) => isEndOf(line, meetAt))) continue;
    for (const [nth, one] of met.entries()) {
      const corners = new Set(one.corners);
      const other = met
        .slice(nth + 1)
        .find((line) =>
          line.corners.every((by) => by === meetAt || !corners.has(by)),
        );
      if (other !== undefined) return { one, other, meetAt };
    }
  }
  return null;
}

/**
 * `lines` with two that end at one corner, where none goes on, made one line
 * that does. Two that meet anywhere else as well stay two: as one they would
 * come back to themselves.
 */
export function joined(lines: readonly Line[]): readonly Line[] {
  const meeting = meetingOf(lines);
  if (meeting === null) return lines;
  const { one, other } = meeting;
  return joined(
    lines
      .filter((line) => line !== other)
      .map((line) => (line === one ? joinedOn(meeting) : line)),
  );
}
