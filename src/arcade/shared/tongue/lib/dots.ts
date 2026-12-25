/** The net itself, a dot to each point of it: how large a letter is judged at. */
const WIDE = 5;
const TALL = 7;
const DOTS = WIDE * TALL;

type Point = readonly [x: number, y: number];

/** The ways of a letter's strokes through the net, each point its place across and down. */
export const waysOf = (letter: string): Point[][] =>
  letter
    .split('|')
    .map((stroke) =>
      stroke
        .split(' ')
        .map((point): Point => [Number(point[0]), Number(point[1])]),
    );

/** A letter as a cheap ROM holds it. */
export type Dots = {
  /** How many of its dots are lit. */
  ink: number;
  /** By dot, how far the nearest lit one is: 0 for a lit one, 1 beside one, 2 further off. */
  off: Uint8Array;
};

const isWithin = (x: number, y: number): boolean =>
  x >= 0 && x < WIDE && y >= 0 && y < TALL;

/** `letter` in dots, moved `right` and `down`; what leaves the net is lost. */
export function dotsOf(letter: string, right = 0, down = 0): Dots {
  const off = new Uint8Array(DOTS).fill(2);
  const light = (x: number, y: number): void => {
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (!isWithin(x + dx, y + dy)) continue;
        const at = (y + dy) * WIDE + x + dx;
        const far = dx === 0 && dy === 0 ? 0 : 1;
        off[at] = Math.min(off[at] ?? 2, far);
      }
    }
  };
  for (const way of waysOf(letter)) {
    for (const [n, [x, y]] of way.entries()) {
      const [fx, fy] = way[n - 1] ?? [x, y];
      const steps = Math.max(1, Math.abs(x - fx), Math.abs(y - fy));
      for (let step = 0; step <= steps; step += 1) {
        const px = fx + Math.round(((x - fx) * step) / steps) + right;
        const py = fy + Math.round(((y - fy) * step) / steps) + down;
        if (isWithin(px, py)) light(px, py);
      }
    }
  }
  return { ink: off.filter((far) => far === 0).length, off };
}

const isLit = ({ off }: Dots, x: number, y: number): boolean =>
  isWithin(x, y) && off[y * WIDE + x] === 0;

/** How unlike two letters are to the eye: every dot only one of them has, by how far from the other it lies. */
export function apart(one: Dots, other: Dots): number {
  let sum = 0;
  for (let at = 0; at < DOTS; at += 1) {
    const [here, there] = [one.off[at] ?? 0, other.off[at] ?? 0];
    if (here === 0) sum += there;
    if (there === 0) sum += here;
  }
  return sum;
}

/** How many squares of four lit dots it has, which is what makes a letter a blot. */
export function blotsOf(dots: Dots): number {
  let blots = 0;
  for (let y = 1; y < TALL; y += 1) {
    for (let x = 1; x < WIDE; x += 1) {
      const isBlot =
        isLit(dots, x, y) &&
        isLit(dots, x - 1, y) &&
        isLit(dots, x, y - 1) &&
        isLit(dots, x - 1, y - 1);
      if (isBlot) blots += 1;
    }
  }
  return blots;
}
