/**
 * How many headings a turn is cut into; 0 is east, and they go clockwise on
 * the screen, y being down.
 */
export const HEADINGS = 32;

const PI = 3.141_592_653_589_793;

/** The sine of `angle`, in the first quarter turn, by its series. */
function sineOf(angle: number): number {
  let term = angle;
  let sum = angle;
  for (let n = 1; n < 12; n += 1) {
    term = (-term * angle * angle) / (2 * n * (2 * n + 1));
    sum += term;
  }
  return sum;
}

const SINES = Float64Array.from({ length: HEADINGS }, (_, k) => {
  const half = HEADINGS / 2;
  const within = k % half;
  const folded = within > half / 2 ? half - within : within;
  return (k >= half ? -1 : 1) * sineOf((folded * PI) / half);
});

const wrapped = (heading: number): number =>
  ((heading % HEADINGS) + HEADINGS) % HEADINGS;

/** How far down the screen one step along `heading`, a whole number, goes. */
export const downOf = (heading: number): number => SINES[wrapped(heading)] ?? 0;

/** How far east one step along `heading` goes. */
export const eastOf = (heading: number): number =>
  downOf(heading + HEADINGS / 4);

/**
 * How long `(dx, dy)` is. What a simulation takes in place of `Math.hypot`,
 * whose last digit is each browser's own.
 */
export function lengthOf(dx: number, dy: number): number {
  const square = dx * dx + dy * dy;
  return Math.sqrt(square);
}

/** The heading nearest the way `(dx, dy)` points, 0 where it points nowhere. */
export function headingOf(dx: number, dy: number): number {
  let best = 0;
  let most = Number.NEGATIVE_INFINITY;
  for (let heading = 0; heading < HEADINGS; heading += 1) {
    const along = dx * eastOf(heading) + dy * downOf(heading);
    if (along > most) {
      most = along;
      best = heading;
    }
  }
  return best;
}

/** `heading` turned at most `by` towards `wanted`, the short way round. */
export function turnedTowards(
  heading: number,
  wanted: number,
  by: number,
): number {
  const gap = wrapped(wanted - heading + HEADINGS / 2) - HEADINGS / 2;
  return wrapped(heading + Math.max(-by, Math.min(by, gap)));
}
