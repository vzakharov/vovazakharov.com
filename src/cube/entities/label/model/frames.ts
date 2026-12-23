import { counted, disc, type Half, rect, set, type Shape } from './shapes';

/**
 * A label's border: how far in from the paper's edge the field starts, and
 * what is printed round a field of `half` its size each way, as wide as `takes`
 * says, in the figure's ink.
 */
export type Frame = {
  margin: number;
  takes: number;
  round: (half: Half) => Shape;
};

/** A rule `wide` across just inside the edges of `half`. */
const rule = ({ along, up }: Half, wide: number): Shape => [
  ...rect([-along, up - wide], [along, up]),
  ...rect([-along, -up], [along, wide - up]),
  ...rect([-along, -up], [wide - along, up]),
  ...rect([along - wide, -up], [along, up]),
];

const framed = ({ along, up }: Half, by: number): Half => ({
  along: along - by,
  up: up - by,
});

/** `each` shape, drawn standing on the line below it, about `apart` along the edges of `half`, facing in. */
function edged({ along, up }: Half, apart: number, each: Shape): Shape {
  const row = (long: number, off: number, turn: number): Shape => {
    const count = Math.round((2 * long) / apart);
    return counted(count, (i) => {
      const x = -long + ((i + 0.5) * 2 * long) / count;
      return set(set(each, { at: [x, -off] }), { turn });
    });
  };
  return [0, 1, 2, 3].flatMap((side) => {
    const [long, off] = side % 2 === 0 ? [along, up] : [up, along];
    return row(long, off, (side * Math.PI) / 2);
  });
}

/** `shape` in each corner of `half`. */
const cornered = ({ along, up }: Half, shape: Shape): Shape =>
  [1, -1].flatMap((x) =>
    [1, -1].flatMap((y) => set(shape, { at: [x * along, y * up] })),
  );

export const BORDERS: readonly Frame[] = [
  // The field to the paper's very edge.
  { margin: 0, takes: 0, round: () => [] },
  { margin: 0.09, takes: 0, round: () => [] },
  {
    margin: 0.07,
    takes: 0.12,
    round: (half) => rule(framed(half, 0.05), 0.045),
  },
  {
    margin: 0.06,
    takes: 0.17,
    round: (half) => [
      ...rule(framed(half, 0.04), 0.06),
      ...rule(framed(half, 0.13), 0.025),
    ],
  },
  // Beads.
  {
    margin: 0.06,
    takes: 0.15,
    round: (half) => edged(framed(half, 0.09), 0.14, disc([0, 0], 0.045)),
  },
  // A saw's teeth.
  {
    margin: 0.05,
    takes: 0.16,
    round: (half) =>
      edged(half, 0.17, [
        [
          [-0.085, 0],
          [0.085, 0],
          [0, 0.14],
        ],
      ]),
  },
  // Blocks.
  {
    margin: 0.07,
    takes: 0.14,
    round: (half) => edged(half, 0.22, rect([-0.055, 0], [0.055, 0.11])),
  },
  // Quarters of a disc in the corners, and a rule.
  {
    margin: 0.08,
    takes: 0.1,
    round: (half) => [
      ...rule(half, 0.04),
      ...cornered(half, disc([0, 0], 0.24)),
    ],
  },
  // Lozenges in the corners between rules.
  {
    margin: 0.06,
    takes: 0.14,
    round: (half) => [
      ...rule(framed(half, 0.07), 0.035),
      ...cornered(framed(half, 0.09), [
        [
          [0.13, 0],
          [0, 0.13],
          [-0.13, 0],
          [0, -0.13],
        ],
      ]),
    ],
  },
];
