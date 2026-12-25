import { TURN } from '../../canvas';
import { SLOT, type Slot } from '../../colour';

/**
 * What a thing is drawn of, in a square from -1 to 1 each way, y down: shapes,
 * each over the ones before, that any number of dots, or a line, can be made of.
 */
export type Point = readonly [number, number];

type Inked = {
  /** 0 cuts away what is there. */
  ink: Slot | 0;
  /** Whether it shows only where the thing already is. */
  within?: boolean;
};

export type Part = Inked &
  (
    | { form: 'oval'; middle: Point; reach: Point }
    /** A stroke, `thick` half its width; never thinner than a dot. */
    | { form: 'limb'; from: Point; to: Point; thick: number }
    | { form: 'poly'; points: readonly Point[] }
    /** Whole dots, `dots` of them each way: an eye, a rivet. */
    | { form: 'bead'; middle: Point; dots: Point }
    /** Scattered grains, the same on the left as on the right. */
    | { form: 'mottle'; grain: number; chance: number; seed: number }
  );

export const oval = (
  x: number,
  y: number,
  rx: number,
  ry: number = rx,
  ink: Inked['ink'] = SLOT.main,
): Part => ({ form: 'oval', middle: [x, y], reach: [rx, ry], ink });

export const limb = (
  from: Point,
  to: Point,
  thick: number,
  ink: Inked['ink'] = SLOT.main,
): Part => ({ form: 'limb', from, to, thick, ink });

export const poly = (
  points: readonly Point[],
  ink: Inked['ink'] = SLOT.main,
): Part => ({ form: 'poly', points, ink });

/** A shape whose corners are `corners`, each an x and a y after it. */
export const area = (
  corners: readonly number[],
  ink: Inked['ink'] = SLOT.main,
): Part =>
  poly(
    Array.from(
      { length: corners.length / 2 },
      (_, n): Point => [corners[n * 2] ?? 0, corners[n * 2 + 1] ?? 0],
    ),
    ink,
  );

/** A box about `(x, y)`, reaching `rx` and `ry` each way. */
export const box = (
  x: number,
  y: number,
  rx: number,
  ry: number,
  ink: Inked['ink'] = SLOT.main,
): Part =>
  area([x - rx, y - ry, x + rx, y - ry, x + rx, y + ry, x - rx, y + ry], ink);

export const bead = (
  x: number,
  y: number,
  wide: number,
  tall: number,
  ink: Inked['ink'] = SLOT.dark,
): Part => ({ form: 'bead', middle: [x, y], dots: [wide, tall], ink });

export const mottle = (
  grain: number,
  chance: number,
  seed: number,
  ink: Inked['ink'],
): Part => ({ form: 'mottle', grain, chance, seed, ink, within: true });

/** `parts`, showing only where the thing already is. */
export const within = (...parts: readonly Part[]): Part[] =>
  parts.map((part) => ({ ...part, within: true }));

/** Every point of `part` moved by `move`. */
function moved(part: Part, move: (point: Point) => Point): Part {
  switch (part.form) {
    case 'oval':
    case 'bead': {
      return { ...part, middle: move(part.middle) };
    }
    case 'limb': {
      return { ...part, from: move(part.from), to: move(part.to) };
    }
    case 'poly': {
      return { ...part, points: part.points.map((point) => move(point)) };
    }
    case 'mottle': {
      return part;
    }
    default: {
      throw new TypeError(`Not a part: ${String(part satisfies never)}`);
    }
  }
}

/** `parts` and the same on the other side. */
export const twin = (...parts: readonly Part[]): Part[] => [
  ...parts,
  ...parts.map((part) => moved(part, ([x, y]) => [-x, y])),
];

/** `parts` and the same below, for what is drawn pointing right. */
export const keeled = (
  ...parts: ReadonlyArray<(side: number) => Part>
): Part[] => parts.flatMap((part) => [part(-1), part(1)]);

/** `count` points about `(x, y)`, the first at `turn` from the right, in turns, as far as `far` says of each. */
export const about = (
  x: number,
  y: number,
  count: number,
  far: (n: number) => number,
  turn = 0,
): Point[] =>
  Array.from({ length: count }, (_, n): Point => {
    const angle = (turn + n / count) * TURN;
    return [x + Math.cos(angle) * far(n), y + Math.sin(angle) * far(n)];
  });
