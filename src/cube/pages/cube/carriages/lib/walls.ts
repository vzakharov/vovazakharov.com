/**
 * The walls of a carriage: its sides with their windows and doors, and what
 * stands across it.
 */
import {
  acrossAt,
  capped,
  DOORS_AT,
  END_AT,
  FLOOR_AT,
  LEFT_RIGHT,
  type Line,
  LINTEL,
  NOSE_AT,
  type Side,
  SIDE_AT,
  sideSkin,
  SKIRT,
  WALL_THICK,
} from './frame';
import type { Coat, Plate } from './plates';
import {
  type Bands,
  bordered,
  type Folding,
  glazed,
  type Hole,
  hole,
  reveal,
  rim,
  type Rounded,
  sheet,
  type Skin,
} from './sheet';

/** What a side is made of. */
export type Walling = Rounded &
  Folding & {
    skin: Bands;
    lining: Bands;
    /** What its windows are rimmed in, and its doors made of outside and in. */
    rims: Coat;
    leaf: Coat;
    leafIn: Coat;
    pane: Coat;
    windows: readonly Hole[];
    /** The windows of its doors, by how wide they are and from where to where. */
    doorPane: readonly [wide: number, sill: number, head: number];
    doorSpan: number;
    /** How high its roof springs from its sides, and how far ahead they go. */
    springsAt: number;
    sidesTo: number;
    /** Its skin where that is not straight. */
    skinOf?: (side: Side) => Skin;
  };

const movingLeaf = (coat: Coat, isLeading: boolean): Coat => ({
  ...coat,
  part: isLeading ? 'leading' : 'trailing',
});

/** One of its doorways' pair of leaves, each sliding into the wall beside it. */
function leaves(
  skin: Skin,
  { rims, leaf, leafIn, pane, doorPane, doorSpan, rounding }: Walling,
  lintel: number,
): Plate[] {
  const [wide, sill, head] = doorPane;
  return [true, false].flatMap((isLeading) => {
    const middle = DOORS_AT + ((isLeading ? 1 : -1) * doorSpan) / 4;
    const whole = hole(middle, doorSpan / 2 - 0.006, [FLOOR_AT, lintel]);
    const window = hole(middle, wide, [sill, head], rounding);
    const cover = {
      u: [whole.from[0], whole.to[0]],
      v: [whole.from[1], whole.to[1]],
      holes: [window],
    } as const;
    const on = (coat: Coat): Coat => movingLeaf(coat, isLeading);
    return [
      ...sheet(skin, on(leaf), { ...cover, raised: -0.014 }),
      ...sheet(skin, on(leafIn), { ...cover, raised: -0.04, isLining: true }),
      ...bordered(skin, on(leaf), whole, [-0.014, -0.04]),
      ...reveal(skin, on(leafIn), window, [-0.014, -0.04]),
      ...glazed(skin, on(pane), window, -0.027),
      ...rim((u, v, out) => skin(u, v, out - 0.014), on(rims), window, {
        wide: 0.016,
        over: 0.008,
        proud: 0.005,
      }),
    ];
  });
}

/** Both of its sides, up to where its roof springs. */
export function walled(walling: Walling): Plate[] {
  const { skin: coats, lining, rims, pane, windows, doorSpan } = walling;
  const { springsAt: spring, sidesTo: end, skinOf = sideSkin, folds } = walling;
  const both = LEFT_RIGHT.flatMap((side) => {
    const skin = skinOf(side);
    const lintel = Math.min(LINTEL, spring);
    const doorway = hole(DOORS_AT, doorSpan, [FLOOR_AT, lintel]);
    const holes = [...windows, doorway];
    const inside = lining[0]?.[1] ?? pane;
    return [
      ...sheet(skin, coats, { u: [0, end], v: [SKIRT, spring], holes, folds }),
      ...sheet(skin, lining, {
        u: [0, end],
        v: [FLOOR_AT, spring],
        holes,
        folds,
        raised: -WALL_THICK,
        isLining: true,
      }),
      ...windows.flatMap((one) => [
        ...rim(skin, rims, one),
        ...reveal(skin, inside, one, [0, -WALL_THICK]),
        ...glazed(skin, pane, one, -0.03, [0]),
      ]),
      ...reveal(skin, rims, doorway, [0.004, -WALL_THICK]),
      ...leaves(skin, walling, lintel),
    ];
  });
  // What is past its middle of a window there is the other half's.
  return both.filter(
    ({ around: [a, b, c, d] }) => a[0] + b[0] + c[0] + d[0] > 0,
  );
}

/** What closes the end of one that has another after it: a wall with a door's window in it. */
export function endWall(
  coat: Coat,
  lining: Coat,
  pane: Coat,
  roof: Line,
  spring: number,
): Plate[] {
  const skin = acrossAt(END_AT);
  const window = hole(0, 0.5, [0.95, 1.6], 0.06);
  const wide = [-SIDE_AT, SIDE_AT] as const;
  return [
    ...sheet(skin, coat, { u: wide, v: [-0.2, spring], holes: [window] }),
    ...capped(coat, roof, spring, END_AT),
    ...sheet(skin, lining, {
      u: wide,
      v: [FLOOR_AT, spring],
      holes: [window],
      raised: -WALL_THICK,
      isLining: true,
    }),
    ...capped(lining, roof, spring, END_AT - WALL_THICK, -1),
    ...reveal(skin, lining, window, [0, -WALL_THICK]),
    ...glazed(skin, pane, window, -0.03),
    // The door it is the window of.
    ...rim(
      (u, v, out) => skin(u, v, -WALL_THICK - out),
      lining,
      hole(0, 0.72, [FLOOR_AT, 1.72], 0.01),
      { wide: 0.03, over: 0, proud: 0.012 },
    ),
  ];
}

/** A flat face at its nose, `half` of it to either side, glazed with `panes`. */
export function faced(
  { skin: coats, lining, rims, pane, springsAt: spring }: Walling,
  half: number,
  panes: readonly Hole[],
  openings: readonly Hole[] = [],
): Plate[] {
  const skin = acrossAt(NOSE_AT);
  const inside = lining[0]?.[1] ?? pane;
  const holes = [...panes, ...openings];
  const u = [-half, half] as const;
  return [
    ...sheet(skin, coats, { u, v: [SKIRT, spring], holes }),
    ...sheet(skin, lining, {
      u,
      v: [FLOOR_AT, spring],
      holes,
      raised: -WALL_THICK,
      isLining: true,
    }),
    ...panes.flatMap((one) => [
      ...rim(skin, rims, one),
      ...glazed(skin, pane, one, -0.03),
    ]),
    ...holes.flatMap((one) => reveal(skin, inside, one, [0, -WALL_THICK])),
  ];
}

/** A wall behind its cab at `x`, up to the ceiling `over` it that springs from `spring`, seen from both sides, with a window in it where one is given. */
export function partition(
  coat: Coat,
  pane: Coat,
  x: number,
  [over, spring]: readonly [Line, number],
  window?: Hole,
): Plate[] {
  const skin = acrossAt(x);
  const holes = window === undefined ? [] : [window];
  const wide = 2 * (SIDE_AT - 0.05);
  const cover = {
    u: [-wide / 2, wide / 2],
    v: [FLOOR_AT, spring],
    holes,
  } as const;
  return [
    ...sheet(skin, coat, cover),
    ...sheet(skin, coat, { ...cover, raised: -WALL_THICK, isLining: true }),
    // Its edge, where a window of the side goes past it.
    ...bordered(skin, coat, hole(0, wide, [FLOOR_AT, spring]), [
      0,
      -WALL_THICK,
    ]),
    ...capped(coat, over, spring, x),
    ...capped(coat, over, spring, x - WALL_THICK, -1),
    ...holes.flatMap((one) => [
      ...reveal(skin, coat, one, [0, -WALL_THICK]),
      ...glazed(skin, pane, one, -0.025),
    ]),
  ];
}
